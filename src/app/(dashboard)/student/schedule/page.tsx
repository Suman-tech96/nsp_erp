"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface ScheduleItem {
  _id: string;
  activityId?: { name: string; category: string };
  daysOfWeek: string[];
  startTime: string;
  endTime: string;
  place: string;
  status: string;
  changeNote?: string;
}

export default function StudentSchedulePage() {
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/schedules")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setSchedules(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">My Schedule &amp; Timetable</h1>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading schedule...</p>
      ) : schedules.length === 0 ? (
        <EmptyState title="No scheduled sessions yet" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {schedules.map((s) => (
            <Card key={s._id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle>{s.activityId?.name || "Session"}</CardTitle>
                    <CardDescription>{s.place}</CardDescription>
                  </div>
                  <StatusBadge status={s.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p className="font-medium">{s.daysOfWeek.join(", ")}</p>
                <p className="text-xs text-muted-foreground">{s.startTime} – {s.endTime}</p>
                {s.changeNote && <p className="text-xs text-amber-700">Note: {s.changeNote}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
