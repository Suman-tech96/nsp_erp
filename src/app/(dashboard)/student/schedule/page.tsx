"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { TimetableGrid, type TimetableSlot } from "@/components/academic/timetable-grid";
import { useCachedFetch } from "@/hooks/use-cached-fetch";

interface ScheduleItem extends TimetableSlot {
  activityId?: { name: string; category: string };
  batchId?: { name: string };
  classId?: { name: string; section?: string };
  changeNote?: string;
}

export default function StudentSchedulePage() {
  const { data: schedules = [], loading } = useCachedFetch<ScheduleItem[]>("/api/v1/schedules");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">My Schedule &amp; Timetable</h1>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading schedule...</p>
      ) : schedules.length === 0 ? (
        <EmptyState title="No scheduled sessions yet" />
      ) : (
        <>
          <TimetableGrid slots={schedules} />
          <div className="grid gap-4 sm:grid-cols-2">
            {schedules.map((s) => {
              const title = s.subjectId?.name
                ? `${s.subjectId.name}${s.subjectId.code ? ` (${s.subjectId.code})` : ""}`
                : s.activityId?.name || "Session";
              const meta = [
                s.batchId?.name,
                s.classId ? `${s.classId.name}${s.classId.section ? ` (${s.classId.section})` : ""}` : undefined,
                s.place,
                s.staffId?.name ? `Teacher: ${s.staffId.name}` : undefined,
              ]
                .filter(Boolean)
                .join(" • ");

              return (
                <Card key={s._id}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle>{title}</CardTitle>
                        <CardDescription>{meta}</CardDescription>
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
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
