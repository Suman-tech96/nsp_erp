import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ExaminationModel } from "@/db/models/exams/examination.model";
import { CourseEnrollmentModel } from "@/db/models/academics/course-enrollment.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { hasStudentType } from "@/lib/rbac/permissions";
import { createExamination, listExaminations } from "@/modules/academic/examination.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  title: z.string().min(2),
  category: z.enum(["Class Test", "Mid-Term", "Final", "Practical", "Other"]).default("Mid-Term"),
  sessionId: z.string().min(1),
  courseId: z.string().min(1),
  batchId: z.string().min(1),
  subjects: z
    .array(
      z.object({
        subjectId: z.string().min(1),
        examDate: z.string(),
        maxMarks: z.number().min(1),
        passingMarks: z.number().min(0),
      })
    )
    .min(1),
  gradingScale: z
    .array(z.object({ grade: z.string().min(1), minPercentage: z.number().min(0).max(100) }))
    .optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "examinations", "R");
  if (!auth.ok) return auth.response;

  const isStudent =
    auth.user.role === "normal_student" || auth.user.role === "course_student";
  if (isStudent && !hasStudentType(auth.user.studentTypes, "course")) {
    return fail("WRONG_STUDENT_TYPE", "Examinations are only available to Course students.", 403);
  }

  let batchId = new URL(req.url).searchParams.get("batchId") ?? undefined;
  let batchIds: string[] | undefined;

  if (isStudent || auth.user.role === "parent") {
    await connectDB();
    let studentId: unknown = null;
    if (isStudent) {
      const stu = await StudentModel.findOne({ userId: auth.user.id }).select("_id").lean();
      studentId = stu?._id ?? null;
    } else {
      const { ParentModel } = await import("@/db/models/people/parent.model");
      const { ParentStudentLinkModel } = await import("@/db/models/people/parent-student-link.model");
      const parent = await ParentModel.findOne({ userId: auth.user.id }).select("_id").lean();
      if (parent) {
        const link = await ParentStudentLinkModel.findOne({ parentId: parent._id, status: "verified" })
          .select("studentId")
          .lean();
        studentId = link?.studentId ?? null;
      }
    }
    if (!studentId) return ok([]);
    const enrs = await CourseEnrollmentModel.find({ studentId, status: "active" })
      .select("batchId")
      .lean();
    if (enrs.length === 0) return ok([]);
    batchIds = enrs.map((e) => e.batchId.toString());
    batchId = undefined;
  }

  const hideUnreleasedPapers = isStudent || auth.user.role === "parent";
  return ok(await listExaminations({ batchId, batchIds, hideUnreleasedPapers }));
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "examinations", "C");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid examination.", 400, parsed.error.flatten());
    const item = await createExamination(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(item, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to create examination.", 500);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "examinations", "U");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  if (!body?.id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const updated = await ExaminationModel.findByIdAndUpdate(
    body.id,
    {
      $set: {
        ...(body.title ? { title: body.title } : {}),
        ...(body.category ? { category: body.category } : {}),
        ...(body.gradingScale ? { gradingScale: body.gradingScale } : {}),
      },
    },
    { new: true }
  ).lean();
  if (!updated) return fail("NOT_FOUND", "Examination not found.", 404);
  return ok(updated);
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "examinations", "D");
  if (!auth.ok) return auth.response;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);

  await connectDB();
  const deleted = await ExaminationModel.findByIdAndDelete(id).lean();
  if (!deleted) return fail("NOT_FOUND", "Examination not found.", 404);
  return ok({ deleted: true });
}
