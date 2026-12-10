import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { ok, fail } from "@/lib/api/response";
import { requireAuth } from "@/lib/rbac/guard";
import { getStudentAttendanceSummary } from "@/modules/academic/academic-attendance.service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  await connectDB();

  let targetStudentId = id;
  if (id === "me" || auth.user.role === "normal_student" || auth.user.role === "course_student") {
    const stu = await StudentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    if (!stu) return fail("NOT_FOUND", "Student profile not found.", 404);
    targetStudentId = stu._id.toString();
  } else if (auth.user.role === "parent") {
    const parent = await ParentModel.findOne({ userId: auth.user.id }).select("_id").lean();
    const link = parent
      ? await ParentStudentLinkModel.findOne({
          parentId: parent._id,
          studentId: targetStudentId,
          status: "verified",
        }).lean()
      : null;
    if (!link) {
      return fail("FORBIDDEN", "You can only view attendance for verified linked children.", 403);
    }
  }

  const summary = await getStudentAttendanceSummary(targetStudentId);
  return ok(summary);
}
