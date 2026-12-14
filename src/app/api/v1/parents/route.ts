import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { StudentModel } from "@/db/models/people/student.model";
import { UserModel } from "@/db/models/access/user.model";
import { ok, fail } from "@/lib/api/response";
import { hashPassword } from "@/lib/auth/password";
import { requirePermission } from "@/lib/rbac/guard";
import { createParentAccount } from "@/modules/shared/parent.service";
import { ServiceError } from "@/modules/shared/student.service";
import { recordAudit } from "@/modules/shared/audit.service";

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  mobile: z.string().min(8).max(15).optional().or(z.literal("")),
  address: z.string().optional(),
  occupation: z.string().optional(),
  password: z.string().min(8).optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  mobile: z.string().optional(),
  password: z.string().min(8).optional().or(z.literal("")),
  address: z.string().optional(),
  occupation: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "R");
  if (!auth.ok) return auth.response;

  await connectDB();
  const parents = await ParentModel.find().sort({ createdAt: -1 }).lean();
  return ok(parents);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "C");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid parent payload.", 400, parsed.error.flatten());
    }
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const parent = await createParentAccount(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip,
    });
    return ok(parent, 201);
  } catch (err) {
    if (err instanceof ServiceError) {
      return fail(err.code, err.message, err.status);
    }
    return fail("INTERNAL_ERROR", "Failed to create parent.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "U");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Invalid parent update.", 400, parsed.error.flatten());
  }

  await connectDB();
  const { id, email, password, ...updates } = parsed.data;
  if (email) {
    const cleanEmail = email.trim().toLowerCase();
    const dup = await ParentModel.findOne({ email: cleanEmail, _id: { $ne: id } }).lean();
    if (dup) return fail("CONFLICT", "Another parent already uses this email.", 409);
    (updates as Record<string, unknown>).email = cleanEmail;
  }
  const existingParent = await ParentModel.findById(id).lean();
  if (!existingParent) return fail("NOT_FOUND", "Parent not found.", 404);

  const updated = await ParentModel.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
  if (!updated) return fail("NOT_FOUND", "Parent not found.", 404);

  if (parsed.data.name || email || password) {
    const newHash = password ? await hashPassword(password) : undefined;
    await UserModel.findByIdAndUpdate(updated.userId, {
      $set: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(email ? { email: email.trim().toLowerCase() } : {}),
        ...(newHash ? { passwordHash: newHash } : {}),
      },
    });

    if (newHash) {
      const links = await ParentStudentLinkModel.find({ parentId: id })
        .populate("studentId", "userId email")
        .lean();
      const studentUserIds = links
        .map((l) => (l.studentId as unknown as { userId?: unknown })?.userId)
        .filter(Boolean);
      if (studentUserIds.length > 0) {
        await UserModel.updateMany(
          { _id: { $in: studentUserIds } },
          { $set: { passwordHash: newHash } }
        );
      }
      const targetEmail = (email || existingParent.email || "").trim().toLowerCase();
      if (targetEmail) {
        await UserModel.updateMany(
          { email: targetEmail, role: { $in: ["normal_student", "course_student", "parent"] } },
          { $set: { passwordHash: newHash } }
        );
      }
    }
  }

  // Keep linked Student records' parent fields in sync
  if (existingParent.email) {
    await StudentModel.updateMany(
      { parentEmail: existingParent.email },
      {
        $set: {
          ...(parsed.data.name ? { parentName: parsed.data.name } : {}),
          ...(email ? { parentEmail: email.trim().toLowerCase() } : {}),
          ...(parsed.data.mobile !== undefined ? { parentMobile: parsed.data.mobile } : {}),
          ...(parsed.data.address !== undefined ? { parentAddress: parsed.data.address } : {}),
          ...(parsed.data.occupation !== undefined ? { parentOccupation: parsed.data.occupation } : {}),
        },
      }
    );
  }
  return ok(updated);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "students_parent_links", "D");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const parent = await ParentModel.findById(id);
  if (!parent) return fail("NOT_FOUND", "Parent not found.", 404);

  await UserModel.findByIdAndUpdate(parent.userId, {
    $set: { status: "deactivated" },
    $inc: { sessionVersion: 1 },
  });

  await recordAudit({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "parent_deactivate",
    area: "students_parent_links",
    targetId: id,
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });

  return ok({ deactivated: true });
}
