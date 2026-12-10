import Link from "next/link";
import { buildReportData } from "@/modules/shared/report.service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChartCard } from "@/components/shared/pie-chart-card";

export const dynamic = "force-dynamic";

export default async function ManagementHomePage() {
  const report = await buildReportData("combined");
  const s = report.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Management Overview (View Only)</h1>
          <p className="text-sm text-muted-foreground">Institution-wide attendance, performance &amp; finance KPIs</p>
        </div>
        <Link href="/management/reports" className="text-sm font-medium text-primary hover:underline">
          Download Reports →
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardDescription>Active Students</CardDescription><CardTitle className="text-2xl">{s.normalStudents + s.courseStudents + s.dualStudents}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Teachers</CardDescription><CardTitle className="text-2xl">{s.teachers}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Exam Pass Rate</CardDescription><CardTitle className="text-2xl">{s.passRate}%</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Fees Collected</CardDescription><CardTitle className="text-2xl">{s.totalPaid} / {s.totalBilled}</CardTitle></CardHeader></Card>
      </div>

      <PieChartCard
        title="Student Enrolment Mix"
        slices={[
          { label: "Normal Only", value: s.normalStudents, color: "#0ea5e9" },
          { label: "Course Only", value: s.courseStudents, color: "#2563eb" },
          { label: "Dual-Enrolled", value: s.dualStudents, color: "#8b5cf6" },
        ]}
      />
    </div>
  );
}
