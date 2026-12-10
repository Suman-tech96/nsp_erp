import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { AuditLogModel } from "@/db/models/system/audit-log.model";
import { ok } from "@/lib/api/response";
import { requireAuth } from "@/lib/rbac/guard";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;

  await connectDB();
  const role = auth.user.role;

  if (role === "super_admin" || role === "admin" || role === "management") {
    const [
      superAdmins,
      admins,
      teachers,
      parents,
      totalStudents,
      pendingStudents,
      approvedStudents,
      rejectedStudents,
      deactivatedStudents,
      normalOnly,
      courseOnly,
      bothTypes,
      pendingLinks,
      auditCount,
    ] = await Promise.all([
      UserModel.countDocuments({ role: "super_admin" }),
      UserModel.countDocuments({ role: "admin" }),
      StaffProfileModel.countDocuments({ status: "active" }),
      ParentModel.countDocuments(),
      StudentModel.countDocuments(),
      StudentModel.countDocuments({ admissionStatus: "pending" }),
      StudentModel.countDocuments({ admissionStatus: "approved" }),
      StudentModel.countDocuments({ admissionStatus: "rejected" }),
      StudentModel.countDocuments({ accountStatus: "deactivated" }),
      StudentModel.countDocuments({ studentTypes: ["normal"] }),
      StudentModel.countDocuments({ studentTypes: ["course"] }),
      StudentModel.countDocuments({ studentTypes: { $all: ["normal", "course"] } }),
      ParentStudentLinkModel.countDocuments({ status: "pending" }),
      role === "super_admin" ? AuditLogModel.countDocuments() : Promise.resolve(0),
    ]);

    return ok({
      role,
      counts: {
        superAdmins,
        admins,
        teachers,
        parents,
        totalStudents,
        pendingStudents,
        approvedStudents,
        rejectedStudents,
        deactivatedStudents,
        normalOnly,
        courseOnly,
        bothTypes,
        pendingLinks,
        auditCount,
      },
    });
  }

  return ok({ role });
}
