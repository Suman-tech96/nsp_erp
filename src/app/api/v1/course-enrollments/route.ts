import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { CourseEnrollmentModel } from "@/db/models/academics/course-enrollment.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { enrollStudentInCourse, listEnrollments } from "@/modules/academic/enrollment.service";
import { promoteOrTransferEnrollments } from "@/modules/academic/promotion.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  studentId: z.string().min(1),
  sessionId: z.string().min(1),
  courseId: z.string().min(1),
  batchId: z.string().min(1),
  classId: z.string().optional(),
  rollNumber: z.string().min(1),
  subjectIds: z.array(z.string()).default([]),
});

const promoteSchema = z.object({
  items: z.array(z.object({ enrollmentId: z.string().min(1), newRollNumber: z.string().min(1) })).min(1),
  mode: z.enum(["promoted", "transferred"]),
  targetSessionId: z.string().min(1),
  targetCourseId: z.string().min(1),
  targetBatchId: z.string().min(1),
  targetClassId: z.string().optional(),
  targetSubjectIds: z.array(z.string()).default([]),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "R");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  let studentId = searchParams.get("studentId") ?? undefined;
  const batchId = searchParams.get("batchId") ?? undefined;
  const status = searchParams.get("status") ?? undefined;

  if (auth.user.role === "course_student" || auth.user.role === "normal_student") {
    await connectDB();
    const stu = await StudentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!stu) return ok([]);
    studentId = stu._id.toString();
  }

  return ok(await listEnrollments({ studentId, batchId, status }));
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "C");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid enrolment.", 400, parsed.error.flatten());
    const item = await enrollStudentInCourse(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to enrol student.", 500);
  }
}

const editEnrollmentSchema = z.object({
  action: z.literal("edit"),
  id: z.string().min(1),
  rollNumber: z.string().min(1).optional(),
  status: z.enum(["active", "ended"]).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "U");
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    if (body?.action === "edit") {
      const parsedEdit = editEnrollmentSchema.safeParse(body);
      if (!parsedEdit.success) return fail("VALIDATION_ERROR", "Invalid enrolment update.", 400);
      await connectDB();
      const { id, rollNumber, status } = parsedEdit.data;
      const updated = await CourseEnrollmentModel.findByIdAndUpdate(
        id,
        {
          $set: {
            ...(rollNumber ? { rollNumber: rollNumber.trim() } : {}),
            ...(status ? { status, ...(status === "ended" ? { endDate: new Date() } : {}) } : {}),
          },
        },
        { new: true }
      ).lean();
      if (!updated) return fail("NOT_FOUND", "Enrolment not found.", 404);
      return ok(updated);
    }

    const parsed = promoteSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid promote/transfer payload.", 400, parsed.error.flatten());
    const result = await promoteOrTransferEnrollments(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(result);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to promote/transfer.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "academic_setup", "D");
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  const deleted = await CourseEnrollmentModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Enrolment not found.", 404);
  return ok({ deleted: true });
}
