import Link from "next/link";
import { connectDB } from "@/db/connection";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { TeacherAssignmentModel } from "@/db/models/daily-work/teacher-assignment.model";
import { ScheduleModel } from "@/db/models/daily-work/schedule.model";
import { ParentQueryModel } from "@/db/models/communication/parent-query.model";
import { getSessionFromCookies } from "@/lib/auth/jwt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function TeacherHomePage() {
  const user = await getSessionFromCookies();
  await connectDB();

  const staff = user ? await StaffProfileModel.findOne({ userId: user.id }).lean() : null;
  const [assignmentCount, scheduleCount, openQueries] = await Promise.all([
    staff ? TeacherAssignmentModel.countDocuments({ staffId: staff._id, status: "active" }) : 0,
    staff ? ScheduleModel.countDocuments({ staffId: staff._id, status: { $ne: "cancelled" } }) : 0,
    ParentQueryModel.countDocuments({ recipientRole: "teacher", status: "open" }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Welcome, {user?.name}</h1>
        <p className="text-sm text-muted-foreground">
          {staff?.employeeCode ? `Employee Code: ${staff.employeeCode} • ` : ""}
          Your assigned classes, activities, attendance, and marks summary
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Assigned Groups</CardDescription>
            <CardTitle className="text-2xl">{Math.max(assignmentCount, scheduleCount)}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs">
            <Link href="/teacher/groups" className="font-medium text-primary hover:underline">
              View My Groups →
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Scheduled Sessions</CardDescription>
            <CardTitle className="text-2xl">{scheduleCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs">
            <Link href="/teacher/attendance" className="font-medium text-primary hover:underline">
              Mark Attendance →
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Open Parent Queries</CardDescription>
            <CardTitle className="text-2xl">{openQueries}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs">
            <Link href="/teacher/queries" className="font-medium text-primary hover:underline">
              Reply to Queries →
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Jump directly to daily teaching tasks</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/teacher/attendance" className="rounded-md border border-border p-3 hover:bg-muted">
            Mark Attendance
          </Link>
          <Link href="/teacher/marks" className="rounded-md border border-border p-3 hover:bg-muted">
            Enter Exam Marks
          </Link>
          <Link href="/teacher/remarks" className="rounded-md border border-border p-3 hover:bg-muted">
            Participation Remarks
          </Link>
          <Link href="/teacher/uploads" className="rounded-md border border-border p-3 hover:bg-muted">
            Upload Study Materials
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
