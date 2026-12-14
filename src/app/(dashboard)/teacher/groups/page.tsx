"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { TimetableGrid, type TimetableSlot } from "@/components/academic/timetable-grid";
import { useCachedFetch } from "@/hooks/use-cached-fetch";

interface AssignmentItem {
  _id: string;
  targetType: string;
  activityId?: { _id: string; name: string; category: string; capacity: number };
  courseId?: { _id: string; name: string; code: string };
  batchId?: { _id: string; name: string };
  classId?: { _id: string; name: string; section?: string };
  subjectId?: { _id: string; name: string; code: string };
  scheduleInfo?: { daysOfWeek: string[]; startTime: string; endTime: string; place: string };
  startDate: string;
  status: string;
}

export default function TeacherGroupsPage() {
  const { data: assignments = [], loading } = useCachedFetch<AssignmentItem[]>(
    "/api/v1/teacher-assignments"
  );
  const { data: mySchedule = [] } = useCachedFetch<TimetableSlot[]>("/api/v1/schedules");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">My Assigned Groups</h1>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading groups...</p>
      ) : assignments.length === 0 ? (
        <EmptyState
          title="No assigned groups yet"
          description="Admin will assign you to activities (Admin → Activities) or academic timetable classes (Admin → Academics → Timetable)."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {assignments.map((a) => {
            const title =
              a.activityId?.name ||
              [a.subjectId?.name, a.batchId?.name].filter(Boolean).join(" — ") ||
              a.courseId?.name ||
              "Academic Group";
            const subtitleParts = [
              a.targetType,
              a.activityId?.category,
              a.courseId?.code,
              a.classId ? `${a.classId.name}${a.classId.section ? ` (${a.classId.section})` : ""}` : undefined,
            ].filter(Boolean);

            return (
              <Card key={a._id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle>{title}</CardTitle>
                      <CardDescription className="capitalize">
                        {subtitleParts.join(" • ")}
                      </CardDescription>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  {a.scheduleInfo && (
                    <p>
                      {a.scheduleInfo.daysOfWeek.join(", ")} • {a.scheduleInfo.startTime}–
                      {a.scheduleInfo.endTime} • {a.scheduleInfo.place}
                    </p>
                  )}
                  <p>Assigned since {new Date(a.startDate).toLocaleDateString("en-GB")}</p>
                  <div className="flex flex-wrap gap-3 pt-1 font-medium text-primary">
                    <Link href="/teacher/attendance" className="hover:underline">
                      Mark Attendance →
                    </Link>
                    {a.targetType === "academic" ? (
                      <Link href="/teacher/marks" className="hover:underline">
                        Enter Marks →
                      </Link>
                    ) : (
                      <Link href="/teacher/remarks" className="hover:underline">
                        Add Remarks →
                      </Link>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {mySchedule.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="text-lg font-semibold">My Weekly Class Timetable</h2>
          <TimetableGrid slots={mySchedule} />
        </div>
      )}
    </div>
  );
}
