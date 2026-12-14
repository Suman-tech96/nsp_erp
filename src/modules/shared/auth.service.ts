import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { StudentModel } from "@/db/models/people/student.model";
import { OtpRequestModel, type OtpPurpose } from "@/db/models/access/otp-request.model";
import {
  generateOtpCode,
  hashOtp,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_RESENDS,
  OTP_RESEND_COOLDOWN_SECONDS,
  verifyOtpHash,
} from "@/lib/auth/otp";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "@/lib/auth/jwt";
import { sendEmail } from "@/lib/notifications/email";
import { recordAudit } from "@/modules/shared/audit.service";
import type { SessionUser } from "@/types/auth";

export class AuthError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number = 400
  ) {
    super(message);
  }
}

export async function requestEmailOtp(email: string, purpose: OtpPurpose, ip?: string) {
  await connectDB();
  const cleanEmail = email.trim().toLowerCase();

  const existing = await OtpRequestModel.findOne({
    email: cleanEmail,
    purpose,
    consumedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  let code: string;
  if (existing) {
    const secondsSinceLast = (Date.now() - existing.lastSentAt.getTime()) / 1000;
    if (secondsSinceLast < OTP_RESEND_COOLDOWN_SECONDS) {
      throw new AuthError(
        "OTP_COOLDOWN",
        `Please wait ${Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - secondsSinceLast)}s before requesting another OTP.`,
        429
      );
    }
    if (existing.resendCount >= OTP_MAX_RESENDS) {
      throw new AuthError(
        "OTP_RESEND_LIMIT",
        "Maximum OTP resend limit reached. Try again later.",
        429
      );
    }
    code = generateOtpCode();
    existing.codeHash = hashOtp(cleanEmail, code);
    existing.resendCount += 1;
    existing.lastSentAt = new Date();
    existing.expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    existing.attempts = 0;
    await existing.save();
  } else {
    code = generateOtpCode();
    await OtpRequestModel.create({
      email: cleanEmail,
      purpose,
      codeHash: hashOtp(cleanEmail, code),
      attempts: 0,
      resendCount: 1,
      lastSentAt: new Date(),
      expiresAt: new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000),
    });
  }

  await sendEmail({
    to: cleanEmail,
    subject: `Nitya Sundaram ERP - Verification Code (${purpose.toUpperCase()})`,
    text: `Your verification OTP is ${code}. It expires in ${OTP_EXPIRY_MINUTES} minutes.`,
  });

  await recordAudit({
    action: "email_otp_request",
    area: "auth",
    details: { email: cleanEmail, purpose },
    ip,
  });

  return {
    expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
  };
}

export async function verifyEmailOtpAndLogin(
  email: string,
  code: string,
  purpose: OtpPurpose = "login",
  ip?: string
) {
  await connectDB();
  const cleanEmail = email.trim().toLowerCase();

  const otpDoc = await OtpRequestModel.findOne({
    email: cleanEmail,
    purpose,
    consumedAt: { $exists: false },
  }).sort({ createdAt: -1 });

  if (!otpDoc) {
    throw new AuthError("OTP_NOT_FOUND", "No active OTP request found.", 400);
  }
  if (otpDoc.expiresAt.getTime() < Date.now()) {
    throw new AuthError("OTP_EXPIRED", "OTP has expired. Request a new one.", 400);
  }
  if (otpDoc.attempts >= OTP_MAX_ATTEMPTS) {
    throw new AuthError("OTP_LOCKED", "Maximum OTP attempts exceeded.", 429);
  }

  const valid = verifyOtpHash(cleanEmail, code, otpDoc.codeHash);
  if (!valid) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    await recordAudit({
      action: "email_otp_verify",
      area: "auth",
      status: "failure",
      details: { email: cleanEmail, attempts: otpDoc.attempts },
      ip,
    });
    throw new AuthError(
      "OTP_INVALID",
      `Invalid OTP. ${Math.max(0, OTP_MAX_ATTEMPTS - otpDoc.attempts)} attempts left.`,
      400
    );
  }

  otpDoc.consumedAt = new Date();
  await otpDoc.save();

  if (purpose === "register") {
    return { verified: true as const };
  }

  const user = await UserModel.findOne({ email: cleanEmail });
  if (!user) {
    throw new AuthError("USER_NOT_FOUND", "No account linked to this email.", 404);
  }
  if (user.status !== "active") {
    throw new AuthError("ACCOUNT_INACTIVE", "Account is inactive or deactivated.", 403);
  }

  user.lastLoginAt = new Date();
  await user.save();

  const sessionUser: SessionUser = {
    id: user._id.toString(),
    role: user.role,
    name: user.name,
    studentTypes: user.studentTypes ?? [],
    sessionVersion: user.sessionVersion,
  };

  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(sessionUser),
    signRefreshToken(sessionUser),
  ]);

  await recordAudit({
    actorId: sessionUser.id,
    actorRole: sessionUser.role,
    action: "login_email_otp",
    area: "auth",
    details: { email: cleanEmail },
    ip,
  });

  return { verified: true as const, user: sessionUser, accessToken, refreshToken };
}

export async function ensureInitialSuperAdmin() {
  if (process.env.NODE_ENV === "production") return;
  const count = await UserModel.countDocuments({ role: "super_admin" });
  if (count > 0) return;

  const email = (process.env.SEED_SUPER_ADMIN_EMAIL || "superadmin@erp.local")
    .trim()
    .toLowerCase();
  const name = process.env.SEED_SUPER_ADMIN_NAME || "Super Admin";
  const mobile = process.env.SEED_SUPER_ADMIN_MOBILE || undefined;
  const password = process.env.SEED_DEFAULT_PASSWORD || "Password@123";

  await UserModel.findOneAndUpdate(
    { email },
    {
      $setOnInsert: {
        name,
        role: "super_admin",
        email,
        ...(mobile ? { mobile } : {}),
        passwordHash: await hashPassword(password),
        studentTypes: [],
        status: "active",
        sessionVersion: 1,
      },
    },
    { upsert: true }
  );
}

export async function loginWithPassword(
  identifier: string, // email or studentIdCode
  password: string,
  otpCode?: string,
  ip?: string
) {
  await connectDB();
  await ensureInitialSuperAdmin();
  const cleanId = identifier.trim().toLowerCase();
  const isEmail = cleanId.includes("@");

  let user = null;
  if (isEmail) {
    // Prioritize staff, then student (so shared student/parent email opens the unified Student panel), then parent
    const candidates = await UserModel.find({ email: cleanId }).select("+passwordHash");
    user =
      candidates.find(
        (u) =>
          u.role === "super_admin" ||
          u.role === "admin" ||
          u.role === "teacher" ||
          u.role === "management"
      ) ||
      candidates.find((u) => u.role === "course_student" || u.role === "normal_student") ||
      candidates[0] ||
      null;
  } else {
    const escapedId = cleanId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const idRegex = new RegExp(`^${escapedId}$`, "i");
    user = await UserModel.findOne({ studentIdCode: idRegex }).select("+passwordHash");
    if (!user) {
      const stu = await StudentModel.findOne({ studentIdCode: idRegex }).select("userId").lean();
      if (stu?.userId) {
        user = await UserModel.findById(stu.userId).select("+passwordHash");
      }
    }
  }

  if (!user || !user.passwordHash) {
    throw new AuthError("INVALID_CREDENTIALS", "Invalid email/ID or password.", 401);
  }
  if (user.status !== "active") {
    throw new AuthError("ACCOUNT_INACTIVE", "Account is inactive or deactivated.", 403);
  }

  const match = await verifyPassword(password, user.passwordHash);
  if (!match) {
    await recordAudit({
      actorId: user._id.toString(),
      actorRole: user.role,
      action: "login_password",
      area: "auth",
      status: "failure",
      ip,
    });
    throw new AuthError("INVALID_CREDENTIALS", "Invalid email/ID or password.", 401);
  }

  const enableEmail2FA = process.env.ENABLE_EMAIL_2FA === "true";
  if (enableEmail2FA && (user.role === "admin" || user.role === "super_admin")) {
    if (!user.email) {
      throw new AuthError("ADMIN_EMAIL_REQUIRED", "Admin email not configured for 2FA.", 400);
    }
    if (!otpCode) {
      const otpResult = await requestEmailOtp(user.email, "2fa", ip);
      return {
        requires2FA: true as const,
        email: user.email,
        ...otpResult,
      };
    }
    const otpDoc = await OtpRequestModel.findOne({
      email: user.email,
      purpose: "2fa",
      consumedAt: { $exists: false },
    }).sort({ createdAt: -1 });

    if (
      !otpDoc ||
      otpDoc.expiresAt.getTime() < Date.now() ||
      otpDoc.attempts >= OTP_MAX_ATTEMPTS ||
      !verifyOtpHash(user.email, otpCode, otpDoc.codeHash)
    ) {
      if (otpDoc) {
        otpDoc.attempts += 1;
        await otpDoc.save();
      }
      throw new AuthError("OTP_INVALID", "Invalid or expired 2FA email OTP.", 401);
    }
    otpDoc.consumedAt = new Date();
    await otpDoc.save();
  }

  user.lastLoginAt = new Date();
  await user.save();

  const sessionUser: SessionUser = {
    id: user._id.toString(),
    role: user.role,
    name: user.name,
    studentTypes: user.studentTypes ?? [],
    sessionVersion: user.sessionVersion,
  };

  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(sessionUser),
    signRefreshToken(sessionUser),
  ]);

  await recordAudit({
    actorId: sessionUser.id,
    actorRole: sessionUser.role,
    action: "login_password",
    area: "auth",
    details: { email: user.email },
    ip,
  });

  return { requires2FA: false as const, user: sessionUser, accessToken, refreshToken };
}

export async function refreshSession(refreshToken: string) {
  const payload = await verifyRefreshToken(refreshToken);
  if (!payload) {
    throw new AuthError("INVALID_REFRESH", "Refresh token invalid or expired.", 401);
  }

  await connectDB();
  const user = await UserModel.findById(payload.sub);
  if (!user || user.status !== "active" || user.sessionVersion !== payload.sessionVersion) {
    throw new AuthError("SESSION_REVOKED", "Session is no longer valid.", 401);
  }

  const sessionUser: SessionUser = {
    id: user._id.toString(),
    role: user.role,
    name: user.name,
    studentTypes: user.studentTypes ?? [],
    sessionVersion: user.sessionVersion,
  };

  const [accessToken, newRefreshToken] = await Promise.all([
    signAccessToken(sessionUser),
    signRefreshToken(sessionUser),
  ]);

  return { user: sessionUser, accessToken, refreshToken: newRefreshToken };
}
