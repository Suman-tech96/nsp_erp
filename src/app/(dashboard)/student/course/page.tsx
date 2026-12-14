"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { TimetableGrid, type TimetableSlot } from "@/components/academic/timetable-grid";

interface EnrollmentItem {
  _id: string;
  rollNumber: string;
  status: string;
  startDate: string;
  endDate?: string;
  sessionId?: { name: string };
  courseId?: { _id: string; name: string; code: string };
  batchId?: { _id: string; name: string };
  classId?: { name: string; section?: string };
  subjectIds?: Array<{ _id: string; name: string; code: string }>;
}

interface SubjectItem {
  _id: string;
  name: string;
  code: string;
}

export default function StudentCoursePage() {
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [courseSubjects, setCourseSubjects] = useState<SubjectItem[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/v1/course-enrollments");
        const data = await res.json();
        if (data.success) {
          setEnrollments(data.data);
          const active = data.data.find((e: EnrollmentItem) => e.status === "active");
          const reqs: Promise<void>[] = [];
          if (active?.batchId?._id) {
            reqs.push(
              fetch(`/api/v1/schedules?targetType=academic&batchId=${active.batchId._id}`)
                .then((r) => r.json())
                .then((tData) => {
                  if (tData.success) setTimetable(tData.data);
                })
            );
          }
          if (active?.courseId?._id) {
            reqs.push(
              fetch(`/api/v1/subjects?courseId=${active.courseId._id}`)
                .then((r) => r.json())
                .then((sData) => {
                  if (sData.success) setCourseSubjects(sData.data);
                })
            );
          }
          await Promise.all(reqs);
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const active = enrollments.find((e) => e.status === "active");
  const history = enrollments.filter((e) => e.status !== "active");
  const displayedSubjects = active?.subjectIds?.length ? active.subjectIds : courseSubjects;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">My Course, Batch &amp; Timetable</h1>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading academic details...</p>
      ) : !active ? (
        <EmptyState title="No active course enrolment" description="Contact Admin for course/batch enrolment." />
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>{active.courseId?.name} ({active.courseId?.code})</CardTitle>
                  <CardDescription>
                    Session: {active.sessionId?.name} • Batch: {active.batchId?.name}
                    {active.classId ? ` • ${active.classId.name} ${active.classId.section || ""}` : ""}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge>Roll No: {active.rollNumber}</Badge>
                  <StatusBadge status={active.status} />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Enrolled Subjects</p>
              <div className="flex flex-wrap gap-2">
                {displayedSubjects.length > 0 ? (
                  displayedSubjects.map((s) => (
                    <Badge key={s._id} variant="outline">{s.name} ({s.code})</Badge>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">No subjects configured for this course yet</span>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Weekly Class Timetable</h2>
            <TimetableGrid slots={timetable} />
          </div>

          {history.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Past Enrolment History</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {history.map((h) => (
                  <div key={h._id} className="flex flex-wrap items-center justify-between rounded border border-border p-3 text-sm">
                    <div>
                      <p className="font-medium">{h.courseId?.name} — {h.batchId?.name} (Roll: {h.rollNumber})</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(h.startDate).toLocaleDateString("en-GB")} – {h.endDate ? new Date(h.endDate).toLocaleDateString("en-GB") : "-"}
                      </p>
                    </div>
                    <StatusBadge status={h.status} />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
