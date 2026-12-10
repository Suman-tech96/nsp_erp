import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { hashPassword } from "@/lib/auth/password";
import { sendEmailAsync } from "@/lib/notifications/email";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

async function generateEmployeeCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `EMP-${year}-`;
  const last = await StaffProfileModel.findOne({
    employeeCode: { $regex: `^${prefix}` },
  })
    .sort({ employeeCode: -1 })
    .select("employeeCode")
    .lean();

  const lastNum = last?.employeeCode
    ? Number(last.employeeCode.replace(prefix, "")) || 0
    : 0;
  return `${prefix}${String(lastNum + 1).padStart(4, "0")}`;
}

export async function createStaffAccount(
  input: {
    name: string;
    email: string;
    mobile?: string;
    specialisations: string[];
    qualification?: string;
    joiningDate?: string;
    password?: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const cleanEmail = input.email.trim().toLowerCase();

  const existing = await UserModel.findOne({ email: cleanEmail });
  if (existing) {
    throw new ServiceError("CONFLICT", "An account with this email already exists.", 409);
  }

  const rawPassword = input.password || process.env.SEED_DEFAULT_PASSWORD || "Password@123";
  const user = await UserModel.create({
    name: input.name.trim(),
    role: "teacher",
    email: cleanEmail,
    ...(input.mobile ? { mobile: input.mobile.trim() } : {}),
    passwordHash: await hashPassword(rawPassword),
    studentTypes: [],
    status: "active",
  });

  const employeeCode = await generateEmployeeCode();
  const staff = await StaffProfileModel.create({
    userId: user._id,
    employeeCode,
    name: input.name.trim(),
    email: cleanEmail,
    mobile: input.mobile?.trim() || undefined,
    specialisations: input.specialisations,
    qualification: input.qualification?.trim() || undefined,
    joiningDate: input.joiningDate ? new Date(input.joiningDate) : new Date(),
    status: "active",
  });

  sendEmailAsync({
    to: cleanEmail,
    subject: "Nitya Sundaram ERP - Teacher / Instructor Account Created",
    text: `Hello ${staff.name}, your Teacher/Instructor account (${employeeCode}) is ready. Sign in using your email: ${cleanEmail}.`,
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "staff_create",
    area: "staff_accounts",
    targetId: staff._id.toString(),
    details: { employeeCode, specialisations: input.specialisations },
    ip: actor.ip,
  });

  return staff;
}

export async function listStaff(search?: string) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (search?.trim()) {
    const regex = new RegExp(search.trim(), "i");
    filter.$or = [
      { name: regex },
      { email: regex },
      { employeeCode: regex },
      { specialisations: regex },
    ];
  }
  return StaffProfileModel.find(filter).sort({ createdAt: -1 }).lean();
}
