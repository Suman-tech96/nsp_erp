import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { OtpRequestModel } from "@/db/models/access/otp-request.model";
import { OTP_MAX_ATTEMPTS, verifyOtpHash } from "@/lib/auth/otp";
import { hashPassword } from "@/lib/auth/password";
import { ok, fail } from "@/lib/api/response";
import { recordAudit } from "@/modules/shared/audit.service";

const schema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  newPassword: z.string().min(8),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid reset payload.", 400, parsed.error.flatten());
    }

    await connectDB();
    const cleanEmail = parsed.data.email.trim().toLowerCase();
    const otpDoc = await OtpRequestModel.findOne({
      email: cleanEmail,
      purpose: "reset",
      consumedAt: { $exists: false },
    }).sort({ createdAt: -1 });

    if (
      !otpDoc ||
      otpDoc.expiresAt.getTime() < Date.now() ||
      otpDoc.attempts >= OTP_MAX_ATTEMPTS ||
      !verifyOtpHash(cleanEmail, parsed.data.code, otpDoc.codeHash)
    ) {
      if (otpDoc) {
        otpDoc.attempts += 1;
        await otpDoc.save();
      }
      return fail("OTP_INVALID", "Invalid or expired reset OTP.", 400);
    }

    const user = await UserModel.findOne({ email: cleanEmail });
    if (!user) {
      return fail("USER_NOT_FOUND", "No user found with this email.", 404);
    }

    otpDoc.consumedAt = new Date();
    await otpDoc.save();

    user.passwordHash = await hashPassword(parsed.data.newPassword);
    user.sessionVersion += 1;
    await user.save();

    await recordAudit({
      actorId: user._id.toString(),
      actorRole: user.role,
      action: "password_reset",
      area: "auth",
      details: { email: cleanEmail },
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });

    return ok({ reset: true });
  } catch {
    return fail("INTERNAL_ERROR", "Password reset failed.", 500);
  }
}
