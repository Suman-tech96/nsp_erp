"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface AttendanceSummary {
  totalSessions: number;
  countedSessions: number;
  attendedSessions: number;
  percentage: number;
  threshold: number;
  lowAttendanceFlag: boolean;
  monthly: Array<{ month: string; total: number; attended: number; percentage: number }>;
  byGroup: Array<{ label: string; total: number; attended: number; percentage: number }>;
  recent: Array<{ _id: string; date: string; mode: string; status: string; remark?: string }>;
}

export default function StudentAttendancePage() {
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/students/me/attendance")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setSummary(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-sm text-muted-foreground">Loading attendance...</p>;
  if (!summary) return <EmptyState title="Attendance summary unavailable" />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">My Attendance</h1>

      {summary.lowAttendanceFlag && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          Warning: Your attendance ({summary.percentage}%) is below the {summary.threshold}% minimum requirement.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Overall Percentage</CardDescription>
            <CardTitle className="text-2xl">{summary.percentage}%</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Threshold: {summary.threshold}%
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Attended (Present + Late)</CardDescription>
            <CardTitle className="text-2xl">{summary.attendedSessions}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Out of {summary.countedSessions} counted</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Sessions</CardDescription>
            <CardTitle className="text-2xl">{summary.totalSessions}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Including Excused</CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>By Subject / Activity</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {summary.byGroup.length === 0 ? <EmptyState title="No sessions yet" /> : summary.byGroup.map((g) => (
              <div key={g.label} className="flex items-center justify-between rounded border p-2.5">
                <span>{g.label} ({g.attended}/{g.total})</span>
                <span className="font-semibold">{g.percentage}%</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Monthly View</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {summary.monthly.length === 0 ? <EmptyState title="No monthly data yet" /> : summary.monthly.map((m) => (
              <div key={m.month} className="flex items-center justify-between rounded border p-2.5">
                <span>{m.month} ({m.attended}/{m.total})</span>
                <span className="font-semibold">{m.percentage}%</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Recent Attendance Log</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {summary.recent.length === 0 ? <EmptyState title="No attendance records yet" /> : summary.recent.map((r) => (
            <div key={r._id} className="flex items-center justify-between rounded border p-2.5">
              <span>{new Date(r.date).toLocaleDateString("en-GB")} ({r.mode}) {r.remark ? `— ${r.remark}` : ""}</span>
              <StatusBadge status={r.status} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
