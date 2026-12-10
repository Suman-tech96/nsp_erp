import { buildReportData } from "@/modules/shared/report.service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ManagementPerformancePage() {
  const report = await buildReportData("course");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Academic Performance (View Only)</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Published Results Count</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{report.summary.resultsCount}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Overall Pass Rate</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{report.summary.passRate}%</CardContent>
        </Card>
      </div>
    </div>
  );
}
