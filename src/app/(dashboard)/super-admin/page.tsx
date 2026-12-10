import Link from "next/link";
import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { AuditLogModel } from "@/db/models/system/audit-log.model";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChartCard } from "@/components/shared/pie-chart-card";

export const dynamic = "force-dynamic";

export default async function SuperAdminHomePage() {
  await connectDB();

  const [
    superAdmins,
    admins,
    teachers,
    parents,
    approvedStudents,
    pendingStudents,
    normalOnly,
    courseOnly,
    bothTypes,
    auditCount,
  ] = await Promise.all([
    UserModel.countDocuments({ role: "super_admin" }),
    UserModel.countDocuments({ role: "admin" }),
    StaffProfileModel.countDocuments({ status: "active" }),
    ParentModel.countDocuments(),
    StudentModel.countDocuments({ admissionStatus: "approved" }),
    StudentModel.countDocuments({ admissionStatus: "pending" }),
    StudentModel.countDocuments({ studentTypes: ["normal"] }),
    StudentModel.countDocuments({ studentTypes: ["course"] }),
    StudentModel.countDocuments({ studentTypes: { $all: ["normal", "course"] } }),
    AuditLogModel.countDocuments(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Super Admin Overview</h1>
          <p className="text-sm text-muted-foreground">
            Institution-wide accounts, admissions, and security telemetry
          </p>
        </div>
        <div className="flex gap-3 text-sm">
          <Link href="/super-admin/admins" className="font-medium text-primary hover:underline">
            Manage Admins →
          </Link>
          <Link href="/super-admin/audit" className="font-medium text-primary hover:underline">
            Audit Logs →
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Admins &amp; Super</CardDescription>
            <CardTitle className="text-2xl">{superAdmins + admins}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {superAdmins} Super, {admins} Admin
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Teachers</CardDescription>
            <CardTitle className="text-2xl">{teachers}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Instructors &amp; faculty</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Approved Students</CardDescription>
            <CardTitle className="text-2xl">{approvedStudents}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {pendingStudents} pending approval
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Parents</CardDescription>
            <CardTitle className="text-2xl">{parents}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Registered guardians</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Audit Events</CardDescription>
            <CardTitle className="text-2xl">{auditCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Immutable security logs</CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PieChartCard
          title="Users by Role"
          description="Active accounts across the institution"
          slices={[
            { label: "Super Admin", value: superAdmins, color: "#4f46e5" },
            { label: "Admin", value: admins, color: "#2563eb" },
            { label: "Teachers", value: teachers, color: "#059669" },
            { label: "Students (Approved)", value: approvedStudents, color: "#d97706" },
            { label: "Parents", value: parents, color: "#7c3aed" },
          ]}
        />
        <PieChartCard
          title="Student Programme Distribution"
          description="Normal, Course, Dual-Type & Pending"
          slices={[
            { label: "Normal Only", value: normalOnly, color: "#0ea5e9" },
            { label: "Course Only", value: courseOnly, color: "#2563eb" },
            { label: "Both Types", value: bothTypes, color: "#8b5cf6" },
            { label: "Pending Approval", value: pendingStudents, color: "#f59e0b" },
          ]}
        />
      </div>
    </div>
  );
}
