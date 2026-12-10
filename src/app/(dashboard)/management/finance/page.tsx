import { buildReportData } from "@/modules/shared/report.service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ManagementFinancePage() {
  const report = await buildReportData("combined");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Finance Overview (View Only)</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Total Fees Billed</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold">{report.summary.totalBilled}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Total Fees Collected</CardTitle></CardHeader>
          <CardContent className="text-2xl font-bold text-emerald-700">{report.summary.totalPaid}</CardContent>
        </Card>
      </div>
    </div>
  );
}
