import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import {
  importMarksCsv,
  listMarksForExam,
  saveExamMarks,
  submitOrReviewMarks,
} from "@/modules/academic/marks.service";
import { ServiceError } from "@/modules/shared/student.service";

const postSchema = z.object({
  subjectId: z.string().min(1),
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        rollNumber: z.string().min(1),
        score: z.number(),
        absent: z.boolean().optional(),
      })
    )
    .min(1),
});

const patchSchema = z.object({
  subjectId: z.string().min(1),
  action: z.enum(["submit", "approve", "return"]),
  returnRemark: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "marks", "R");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const subjectId = new URL(req.url).searchParams.get("subjectId") ?? undefined;
  return ok(await listMarksForExam(id, subjectId));
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "marks", "C");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const ip = req.headers.get("x-forwarded-for") ?? undefined;
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      const file = fd.get("file");
      const subjectId = String(fd.get("subjectId") || "");
      if (!file || !(file instanceof File) || !subjectId) {
        return fail("VALIDATION_ERROR", "File and subjectId are required.", 400);
      }
      const buf = Buffer.from(await file.arrayBuffer());
      const report = await importMarksCsv(id, subjectId, buf, {
        id: auth.user.id,
        role: auth.user.role,
        ip,
      });
      return ok(report, 201);
    }

    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid marks payload.", 400, parsed.error.flatten());
    const result = await saveExamMarks(
      { examId: id, ...parsed.data },
      { id: auth.user.id, role: auth.user.role, ip }
    );
    return ok(result, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to save marks.", 500);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "marks", "U");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid marks review payload.", 400);

    const result = await submitOrReviewMarks(
      { examId: id, ...parsed.data },
      { id: auth.user.id, role: auth.user.role, ip: req.headers.get("x-forwarded-for") ?? undefined }
    );
    return ok(result);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to update marks status.", 500);
  }
}
