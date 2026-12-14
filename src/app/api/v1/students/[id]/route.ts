import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { UserModel } from "@/db/models/access/user.model";
import { ok, fail } from "@/lib/api/response";
import { hashPassword } from "@/lib/auth/password";
import { requirePermission } from "@/lib/rbac/guard";
import { recordAudit } from "@/modules/shared/audit.service";

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  mobile: z.string().optional(),
  address: z.string().min(3).optional(),
  birthDate: z.string().optional(),
  parentName: z.string().optional(),
  parentEmail: z.string().email().optional().or(z.literal("")),
  parentMobile: z.string().optional(),
  parentAddress: z.string().optional(),
  parentRelation: z.enum(["father", "mother", "guardian"]).optional(),
  parentOccupation: z.string().optional(),
  admissionDetails: z.string().optional(),
  studentTypes: z.array(z.enum(["normal", "course"])).min(1).optional(),
  accountStatus: z.enum(["active", "deactivated"]).optional(),
  guardianConsentConsented: z.boolean().optional(),
  newPassword: z.string().min(8).optional().or(z.literal("")),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "students_parent_links", "R");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  await connectDB();
  const student = await StudentModel.findById(id).lean();
  if (!student) return fail("NOT_FOUND", "Student not found.", 404);
  return ok(student);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "students_parent_links", "U");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Invalid student update.", 400, parsed.error.flatten());
  }

  await connectDB();
  const student = await StudentModel.findById(id);
  if (!student) return fail("NOT_FOUND", "Student not found.", 404);

  const { guardianConsentConsented, email, birthDate, newPassword, ...rest } = parsed.data;
  if (email) {
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail !== student.email) {
      const dup = await StudentModel.findOne({ email: cleanEmail, _id: { $ne: id } }).lean();
      if (dup) return fail("CONFLICT", "Another student already uses this email.", 409);
      student.email = cleanEmail;
    }
  }
  if (birthDate && !Number.isNaN(Date.parse(birthDate))) {
    student.birthDate = new Date(birthDate);
  }
  Object.assign(student, rest);

  if (guardianConsentConsented !== undefined) {
    student.guardianConsent = {
      consented: guardianConsentConsented,
      version: "v1.0",
      consentedAt: new Date(),
      method: "signed_form",
      guardianName: student.parentName,
      guardianEmail: student.parentEmail,
    };
  }

  await student.save();

  if (
    parsed.data.parentName !== undefined ||
    parsed.data.parentEmail !== undefined ||
    parsed.data.parentMobile !== undefined ||
    parsed.data.parentAddress !== undefined ||
    parsed.data.parentOccupation !== undefined
  ) {
    const links = await ParentStudentLinkModel.find({ studentId: student._id }).select("parentId").lean();
    const parentIds = links.map((l) => l.parentId);
    const parentUpdate = {
      ...(parsed.data.parentName ? { name: parsed.data.parentName } : {}),
      ...(parsed.data.parentEmail ? { email: parsed.data.parentEmail.trim().toLowerCase() } : {}),
      ...(parsed.data.parentMobile !== undefined ? { mobile: parsed.data.parentMobile } : {}),
      ...(parsed.data.parentAddress !== undefined ? { address: parsed.data.parentAddress } : {}),
      ...(parsed.data.parentOccupation !== undefined ? { occupation: parsed.data.parentOccupation } : {}),
    };
    if (parentIds.length > 0) {
      await ParentModel.updateMany({ _id: { $in: parentIds } }, { $set: parentUpdate });
    } else if (student.parentEmail) {
      await ParentModel.updateMany({ email: student.parentEmail }, { $set: parentUpdate });
    }
  }

  if (student.userId && (parsed.data.studentTypes || parsed.data.name || email || parsed.data.accountStatus || newPassword)) {
    const nextRole = parsed.data.studentTypes
      ? parsed.data.studentTypes.includes("course")
        ? "course_student"
        : "normal_student"
      : undefined;
    const newHash = newPassword ? await hashPassword(newPassword) : undefined;
    await UserModel.findByIdAndUpdate(student.userId, {
      $set: {
        ...(parsed.data.studentTypes ? { studentTypes: parsed.data.studentTypes } : {}),
        ...(nextRole ? { role: nextRole } : {}),
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(email ? { email: email.trim().toLowerCase() } : {}),
        ...(parsed.data.accountStatus ? { status: parsed.data.accountStatus } : {}),
        ...(newHash ? { passwordHash: newHash } : {}),
      },
      ...(parsed.data.accountStatus === "deactivated" ? { $inc: { sessionVersion: 1 } } : {}),
    });

    if (newHash && student.parentEmail && student.parentEmail === student.email) {
      await UserModel.updateMany(
        { email: student.parentEmail, role: "parent" },
        { $set: { passwordHash: newHash } }
      );
    }
  }

  await recordAudit({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "student_update",
    area: "students_parent_links",
    targetId: student._id.toString(),
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });

  return ok(student);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "students_parent_links", "D");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  await connectDB();
  const student = await StudentModel.findById(id);
  if (!student) return fail("NOT_FOUND", "Student not found.", 404);

  await StudentModel.findByIdAndDelete(id);
  if (student.userId) {
    await UserModel.findByIdAndUpdate(student.userId, {
      $set: { status: "deactivated" },
      $inc: { sessionVersion: 1 },
    });
  }
  await recordAudit({
    actorId: auth.user.id,
    actorRole: auth.user.role,
    action: "student_delete",
    area: "students_parent_links",
    targetId: id,
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });

  return ok({ deleted: true });
}
