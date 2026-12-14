import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { hasStudentType } from "@/lib/rbac/permissions";
import {
  listPublishedResults,
  publishExamResults,
  reopenExamForCorrection,
} from "@/modules/academic/result.service";
import { ServiceError } from "@/modules/shared/student.service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "results_report_cards", "R");
  if (!auth.ok) return auth.response;

  try {
    const isStudent =
      auth.user.role === "normal_student" || auth.user.role === "course_student";
    const isParent = auth.user.role === "parent";

    const { id } = await context.params;
    let studentId = new URL(req.url).searchParams.get("studentId") ?? undefined;

    if (isStudent || isParent) {
      await connectDB();
      let stu = await StudentModel.findOne({ userId: auth.user.id })
        .select("_id studentTypes")
        .lean();

      if (!stu && isParent) {
        const parent = await ParentModel.findOne({ userId: auth.user.id }).select("_id").lean();
        if (parent) {
          const link = await ParentStudentLinkModel.findOne({
            parentId: parent._id,
            status: "verified",
          })
            .select("studentId")
            .lean();
          if (link?.studentId) {
            stu = await StudentModel.findById(link.studentId)
              .select("_id studentTypes")
              .lean();
          }
        }
      }

      if (!stu) return ok([]);

      const effectiveTypes = stu.studentTypes?.length
        ? stu.studentTypes
        : auth.user.studentTypes;
      if (isStudent && !hasStudentType(effectiveTypes, "course")) {
        return fail("WRONG_STUDENT_TYPE", "Results are only available to Course students.", 403);
      }

      studentId = stu._id.toString();
    }

    return ok(
      await listPublishedResults({
        examId: id === "all" ? undefined : id,
        studentId,
      })
    );
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to load published results.", 500);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePermission(req, "results_report_cards", "P");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const actor = {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    };

    if (body?.action === "reopen") {
      if (!body.reason) return fail("VALIDATION_ERROR", "Reason is required to reopen results.", 400);
      return ok(await reopenExamForCorrection(id, body.reason, actor));
    }

    return ok(await publishExamResults(id, actor, body?.reopenReason), 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to publish results.", 500);
  }
}
