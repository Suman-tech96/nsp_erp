import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { ExaminationModel } from "@/db/models/exams/examination.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { hasStudentType } from "@/lib/rbac/permissions";
import { attachQuestionPaper } from "@/modules/academic/examination.service";
import { ServiceError } from "@/modules/shared/student.service";

const postSchema = z.object({
  subjectId: z.string().min(1),
  title: z.string().min(2),
  fileName: z.string().min(3),
  fileSizeBytes: z.number().int().min(1).default(1024),
  fileUrl: z.string().min(1),
  releaseAt: z.string().min(8),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "examinations", "R");
  if (!auth.ok) return auth.response;

  const isStudent =
    auth.user.role === "normal_student" || auth.user.role === "course_student";
  if (isStudent && !hasStudentType(auth.user.studentTypes, "course")) {
    return fail("WRONG_STUDENT_TYPE", "Question papers are only for Course students.", 403);
  }

  const { id } = await context.params;
  await connectDB();
  const exam = await ExaminationModel.findById(id)
    .populate("subjects.subjectId", "name code")
    .lean();
  if (!exam) return fail("NOT_FOUND", "Examination not found.", 404);

  const restrict = isStudent || auth.user.role === "parent";
  const now = Date.now();
  const papers = exam.subjects
    .filter((s) => s.questionPaper?.fileUrl)
    .map((s) => {
      const released = !s.questionPaper?.releaseAt || new Date(s.questionPaper.releaseAt).getTime() <= now;
      if (restrict && !released) {
        return {
          subject: s.subjectId,
          title: s.questionPaper?.title,
          releaseAt: s.questionPaper?.releaseAt,
          released: false,
        };
      }
      return {
        subject: s.subjectId,
        ...s.questionPaper,
        released: true,
      };
    });

  return ok(papers);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "documents", "C");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid question paper payload.", 400, parsed.error.flatten());

    const exam = await attachQuestionPaper(
      { examId: id, ...parsed.data },
      { id: auth.user.id, role: auth.user.role, ip: req.headers.get("x-forwarded-for") ?? undefined }
    );
    return ok(exam, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to upload question paper.", 500);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "documents", "U");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await req.json();
  if (!body?.subjectId) return fail("VALIDATION_ERROR", "subjectId is required.", 400);

  await connectDB();
  const exam = await ExaminationModel.findById(id);
  if (!exam) return fail("NOT_FOUND", "Examination not found.", 404);

  const sub = exam.subjects.find((s) => s.subjectId.toString() === body.subjectId);
  if (!sub || !sub.questionPaper) {
    return fail("NOT_FOUND", "Question paper not found for this subject.", 404);
  }

  if (body.title) sub.questionPaper.title = String(body.title).trim();
  if (body.releaseAt) sub.questionPaper.releaseAt = new Date(body.releaseAt);
  if (body.fileUrl) sub.questionPaper.fileUrl = String(body.fileUrl).trim();
  if (body.fileName) sub.questionPaper.fileName = String(body.fileName).trim();

  await exam.save();
  return ok(exam);
}
