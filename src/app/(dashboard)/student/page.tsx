import Link from "next/link";
import { connectDB } from "@/db/connection";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { getSessionFromCookies } from "@/lib/auth/jwt";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { PieChartCard } from "@/components/shared/pie-chart-card";

export const dynamic = "force-dynamic";

export default async function StudentHomePage() {
  const user = await getSessionFromCookies();
  await connectDB();

  let student = user ? await StudentModel.findOne({ userId: user.id }).lean() : null;
  if (!student && user?.role === "parent") {
    const parent = await ParentModel.findOne({ userId: user.id }).select("_id").lean();
    if (parent) {
      const link = await ParentStudentLinkModel.findOne({ parentId: parent._id, status: "verified" })
        .select("studentId")
        .lean();
      if (link?.studentId) {
        student = await StudentModel.findById(link.studentId).lean();
      }
    }
  }

  const activeTypes = student?.studentTypes?.length ? student.studentTypes : user?.studentTypes ?? [];
  const hasNormal = activeTypes.includes("normal") ? 1 : 0;
  const hasCourse = activeTypes.includes("course") ? 1 : 0;
  const hasEmergency = student?.emergencyContact?.phone ? 1 : 0;
  const hasConsent = student?.guardianConsent?.consented ? 1 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome, {student?.name || user?.name}</h1>
          <p className="text-sm text-muted-foreground">
            Student ID: <span className="font-mono">{student?.studentIdCode || "Pending"}</span> | Active types:{" "}
            {activeTypes.join(", ") || "None"}
          </p>
        </div>
        <Link href="/student/profile" className="text-sm font-medium text-primary hover:underline">
          View / Edit Profile →
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Student ID</CardDescription>
            <CardTitle className="font-mono text-xl">{student?.studentIdCode || "-"}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Official institution ID</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Programmes</CardDescription>
            <CardTitle className="text-xl capitalize">{activeTypes.join(" & ") || "None"}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Use header switcher if dual-enrolled
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Admission Status</CardDescription>
            <div className="pt-1">
              <StatusBadge status={student?.admissionStatus || "approved"} />
            </div>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Verified by Admin</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Account Status</CardDescription>
            <div className="pt-1">
              <StatusBadge status={student?.accountStatus || "active"} />
            </div>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Portal access</CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PieChartCard
          title="Programme & Profile Readiness"
          description="Your enrolled programmes and profile verification"
          slices={[
            { label: "Normal Activities", value: hasNormal, color: "#0ea5e9" },
            { label: "Course Academics", value: hasCourse, color: "#2563eb" },
            { label: "Emergency Contact", value: hasEmergency, color: "#10b981" },
            { label: "DPDP Consent", value: hasConsent, color: "#8b5cf6" },
          ]}
        />
        <Card>
          <CardHeader>
            <CardTitle>Quick Links</CardTitle>
            <CardDescription>Navigate to your active modules</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
            <Link href="/student/profile" className="rounded-md border border-border p-3 hover:bg-muted">
              My Profile &amp; ID Card
            </Link>
            <Link href="/student/attendance" className="rounded-md border border-border p-3 hover:bg-muted">
              Attendance Summary
            </Link>
            <Link href="/student/leave" className="rounded-md border border-border p-3 hover:bg-muted">
              Leave Requests
            </Link>
            <Link href="/student/queries" className="rounded-md border border-border p-3 hover:bg-muted">
              Teacher &amp; Admin Queries
            </Link>
            <Link href="/student/consent" className="rounded-md border border-border p-3 hover:bg-muted">
              Guardian &amp; Consent
            </Link>
            <Link href="/student/notices" className="rounded-md border border-border p-3 hover:bg-muted">
              Institution Notices
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
