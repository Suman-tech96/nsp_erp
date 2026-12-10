import Link from "next/link";
import { connectDB } from "@/db/connection";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChartCard } from "@/components/shared/pie-chart-card";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  await connectDB();

  const [studentFacets, teachers, parents, pendingLinks] = await Promise.all([
    StudentModel.aggregate([
      {
        $facet: {
          total: [{ $count: "count" }],
          approved: [{ $match: { admissionStatus: "approved", accountStatus: "active" } }, { $count: "count" }],
          pending: [{ $match: { admissionStatus: "pending" } }, { $count: "count" }],
          rejected: [{ $match: { admissionStatus: "rejected" } }, { $count: "count" }],
          deactivated: [{ $match: { accountStatus: "deactivated" } }, { $count: "count" }],
          normalOnly: [{ $match: { studentTypes: ["normal"] } }, { $count: "count" }],
          courseOnly: [{ $match: { studentTypes: ["course"] } }, { $count: "count" }],
          bothTypes: [{ $match: { studentTypes: { $all: ["normal", "course"] } } }, { $count: "count" }],
        },
      },
    ]),
    StaffProfileModel.countDocuments({ status: "active" }),
    ParentModel.countDocuments(),
    ParentStudentLinkModel.countDocuments({ status: "pending" }),
  ]);

  const f = studentFacets[0] ?? {};
  const totalStudents = f.total?.[0]?.count ?? 0;
  const approvedStudents = f.approved?.[0]?.count ?? 0;
  const pendingStudents = f.pending?.[0]?.count ?? 0;
  const rejectedStudents = f.rejected?.[0]?.count ?? 0;
  const deactivatedStudents = f.deactivated?.[0]?.count ?? 0;
  const normalOnly = f.normalOnly?.[0]?.count ?? 0;
  const courseOnly = f.courseOnly?.[0]?.count ?? 0;
  const bothTypes = f.bothTypes?.[0]?.count ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Overview</h1>
          <p className="text-sm text-muted-foreground">
            Admissions, student types, staff, and parent verification summary
          </p>
        </div>
        <div className="flex gap-3 text-sm">
          <Link href="/admin/students" className="font-medium text-primary hover:underline">
            Students →
          </Link>
          <Link href="/admin/parents" className="font-medium text-primary hover:underline">
            Parents →
          </Link>
          <Link href="/admin/teachers" className="font-medium text-primary hover:underline">
            Teachers →
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Students</CardDescription>
            <CardTitle className="text-2xl">{totalStudents}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {approvedStudents} active, {deactivatedStudents} deactivated
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Approvals</CardDescription>
            <CardTitle className="text-2xl">{pendingStudents}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Awaiting Admin review
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Teachers</CardDescription>
            <CardTitle className="text-2xl">{teachers}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Activities &amp; Academics
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Parents &amp; Links</CardDescription>
            <CardTitle className="text-2xl">{parents}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {pendingLinks} link(s) pending verification
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PieChartCard
          title="Student Types"
          description="Normal, Course, and Dual-Enrolled students"
          slices={[
            { label: "Normal (Activities)", value: normalOnly, color: "#0ea5e9" },
            { label: "Course (Academics)", value: courseOnly, color: "#2563eb" },
            { label: "Both Types", value: bothTypes, color: "#8b5cf6" },
          ]}
        />
        <PieChartCard
          title="Admission & Account Status"
          description="Current pipeline across all student records"
          slices={[
            { label: "Approved & Active", value: approvedStudents, color: "#10b981" },
            { label: "Pending Approval", value: pendingStudents, color: "#f59e0b" },
            { label: "Deactivated", value: deactivatedStudents, color: "#ef4444" },
            { label: "Rejected", value: rejectedStudents, color: "#64748b" },
          ]}
        />
      </div>
    </div>
  );
}
