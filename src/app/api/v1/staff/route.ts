import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { ok, fail } from "@/lib/api/response";
import { hashPassword } from "@/lib/auth/password";
import { requirePermission } from "@/lib/rbac/guard";
import { createStaffAccount, listStaff } from "@/modules/shared/staff.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  mobile: z.string().min(8).max(15).optional().or(z.literal("")),
  specialisations: z.array(z.string()).default([]),
  qualification: z.string().optional(),
  joiningDate: z.string().optional(),
  password: z.string().min(8).optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  mobile: z.string().optional(),
  password: z.string().min(8).optional().or(z.literal("")),
  specialisations: z.array(z.string()).optional(),
  qualification: z.string().optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "staff_accounts", "R");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") ?? undefined;
  const items = await listStaff(search);
  return ok(items);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "staff_accounts", "C");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid staff payload.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const staff = await createStaffAccount(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(staff, 201);
  } catch (err) {
    if (err instanceof ServiceError) {
      return fail(err.code, err.message, err.status);
    }
    return fail("INTERNAL_ERROR", "Failed to create staff profile.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "staff_accounts", "U");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Invalid staff update.", 400, parsed.error.flatten());
  }

  await connectDB();
  const { id, email, password, ...updates } = parsed.data;
  if (email) {
    const cleanEmail = email.trim().toLowerCase();
    const dup = await StaffProfileModel.findOne({ email: cleanEmail, _id: { $ne: id } }).lean();
    if (dup) return fail("CONFLICT", "Another staff member already uses this email.", 409);
    (updates as Record<string, unknown>).email = cleanEmail;
  }
  const updated = await StaffProfileModel.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true }
  ).lean();

  if (!updated) {
    return fail("NOT_FOUND", "Staff profile not found.", 404);
  }

  if (parsed.data.name || email || password || parsed.data.mobile !== undefined || parsed.data.status) {
    const { UserModel } = await import("@/db/models/access/user.model");
    await UserModel.findByIdAndUpdate(updated.userId, {
      $set: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(email ? { email: email.trim().toLowerCase() } : {}),
        ...(password ? { passwordHash: await hashPassword(password) } : {}),
        ...(parsed.data.mobile !== undefined ? { mobile: parsed.data.mobile || undefined } : {}),
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
      },
    });
  }
  return ok(updated);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "staff_accounts", "D");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await StaffProfileModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Staff profile not found.", 404);
  const { UserModel } = await import("@/db/models/access/user.model");
  await UserModel.findByIdAndUpdate(deleted.userId, {
    $set: { status: "deactivated" },
    $inc: { sessionVersion: 1 },
  });
  return ok({ deleted: true });
}
