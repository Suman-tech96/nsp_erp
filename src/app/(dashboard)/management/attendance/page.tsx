import { buildReportData } from "@/modules/shared/report.service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ManagementAttendancePage() {
  const report = await buildReportData("combined");
  const breakdown = report.summary.attendanceBreakdown as Array<{
    _id: { mode: string; status: string };
    count: number;
  }>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Attendance Analytics (View Only)</h1>
      <Card>
        <CardHeader><CardTitle>Attendance Breakdown by Mode &amp; Status</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {breakdown.length === 0 ? (
            <p className="text-muted-foreground">No attendance sessions recorded yet.</p>
          ) : (
            breakdown.map((b, i) => (
              <div key={i} className="flex justify-between rounded border p-2.5">
                <span className="capitalize">{b._id.mode} — {b._id.status}</span>
                <span className="font-semibold">{b.count}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
