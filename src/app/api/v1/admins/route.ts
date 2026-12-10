import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { hashPassword } from "@/lib/auth/password";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { sendEmailAsync } from "@/lib/notifications/email";
import { recordAudit } from "@/modules/shared/audit.service";

const createAdminSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  mobile: z.string().min(8).max(15).optional().or(z.literal("")),
  password: z.string().min(8),
  role: z.enum(["admin", "super_admin"]).default("admin"),
});

const patchAdminSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  mobile: z.string().min(8).max(15).optional().or(z.literal("")),
  status: z.enum(["active", "inactive", "deactivated"]).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "staff_accounts", "R");
  if (!auth.ok) return auth.response;

  await connectDB();
  const filter =
    auth.user.role === "super_admin"
      ? { role: { $in: ["admin", "super_admin"] } }
      : { role: "admin" };

  const admins = await UserModel.find(filter)
    .select("name email mobile role status lastLoginAt createdAt")
    .sort({ createdAt: -1 })
    .lean();

  return ok(admins);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "staff_accounts", "C");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = createAdminSchema.safeParse(body);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Invalid admin payload.", 400, parsed.error.flatten());
  }

  if (parsed.data.role === "super_admin" && auth.user.role !== "super_admin") {
    return fail("FORBIDDEN", "Only Super Admin can create Super Admin accounts.", 403);
  }

  await connectDB();
  const cleanEmail = parsed.data.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email: cleanEmail });
  if (existing) {
    return fail("CONFLICT", "An account with this email already exists.", 409);
  }

  const created = await UserModel.create({
    name: parsed.data.name,
    email: cleanEmail,
    ...(parsed.data.mobile ? { mobile: parsed.data.mobile.trim() } : {}),
    passwordHash: await hashPassword(parsed.data.password),
    role: parsed.data.role,
    status: "active",
  });

  sendEmailAsync({
    to: cleanEmail,
    subject: "Welcome to Nitya Sundaram ERP",
    text: `Hello ${created.name}, your ${created.role.replace("_", " ")} account has been created. Sign in using your email: ${cleanEmail}.`,
  });

  await recordAudit({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "admin_create",
    area: "staff_accounts",
    targetId: created._id.toString(),
    details: { role: parsed.data.role, email: cleanEmail },
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });

  return ok(
    {
      id: created._id.toString(),
      name: created.name,
      email: created.email,
      role: created.role,
      status: created.status,
    },
    201
  );
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "staff_accounts", "U");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = patchAdminSchema.safeParse(body);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Invalid admin update.", 400, parsed.error.flatten());
  }

  await connectDB();
  const target = await UserModel.findById(parsed.data.id);
  if (!target) {
    return fail("NOT_FOUND", "Admin account not found.", 404);
  }
  if (target.role === "super_admin" && auth.user.role !== "super_admin") {
    return fail("FORBIDDEN", "Only Super Admin can modify Super Admin accounts.", 403);
  }

  if (parsed.data.name) target.name = parsed.data.name;
  if (parsed.data.email) {
    const cleanEmail = parsed.data.email.trim().toLowerCase();
    if (cleanEmail !== target.email) {
      const dup = await UserModel.findOne({ email: cleanEmail, _id: { $ne: target._id } }).lean();
      if (dup) return fail("CONFLICT", "Another account already uses this email.", 409);
      target.email = cleanEmail;
    }
  }
  if (parsed.data.mobile !== undefined) target.mobile = parsed.data.mobile || undefined;
  if (parsed.data.status) {
    target.status = parsed.data.status;
    if (parsed.data.status !== "active") target.sessionVersion += 1;
  }
  await target.save();

  await recordAudit({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "admin_update",
    area: "staff_accounts",
    targetId: target._id.toString(),
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });

  return ok(target);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "staff_accounts", "D");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id query param is required.", 400);
  if (id === auth.user.id) return fail("FORBIDDEN", "Cannot archive your own active account.", 400);

  await connectDB();
  const target = await UserModel.findById(id);
  if (!target) return fail("NOT_FOUND", "Account not found.", 404);
  if (target.role === "super_admin" && auth.user.role !== "super_admin") {
    return fail("FORBIDDEN", "Only Super Admin can archive Super Admin accounts.", 403);
  }

  target.status = "deactivated";
  target.sessionVersion += 1;
  await target.save();

  await recordAudit({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "admin_deactivate",
    area: "staff_accounts",
    targetId: target._id.toString(),
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });

  return ok({ deactivated: true });
}
