"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  ActivityAttendanceSheet,
  type AttendanceRowStudent,
} from "@/components/activity/activity-attendance-sheet";
import type { AttendanceStatus } from "@/db/models/daily-work/attendance-record.model";

interface ActivityOption { _id: string; name: string }
interface BatchOption { _id: string; name: string }
interface SubjectOption { _id: string; name: string; code: string }
interface SessionItem {
  _id: string;
  date: string;
  activityId?: { name: string };
  batchId?: { name: string };
  subjectId?: { name: string };
  records: Array<{
    _id: string;
    status: AttendanceStatus;
    studentId?: { name: string; studentIdCode?: string };
    pendingEdit?: { requestedStatus: string; reason: string };
  }>;
}

export default function TeacherAttendancePage() {
  const [mode, setMode] = useState<"activity" | "academic">("activity");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const [activities, setActivities] = useState<ActivityOption[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);

  const [activityId, setActivityId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [subjectId, setSubjectId] = useState("");

  const [students, setStudents] = useState<AttendanceRowStudent[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/activities").then((r) => r.json()),
      fetch("/api/v1/batches").then((r) => r.json()),
      fetch("/api/v1/subjects").then((r) => r.json()),
    ]).then(([a, b, s]) => {
      if (a.success) setActivities(a.data);
      if (b.success) setBatches(b.data);
      if (s.success) setSubjects(s.data);
    });
  }, []);

  async function loadRosterAndHistory() {
    setError(null);
    if (mode === "activity" && activityId) {
      const [alRes, hRes] = await Promise.all([
        fetch(`/api/v1/activity-allocations?activityId=${activityId}`).then((r) => r.json()),
        fetch(`/api/v1/activity-attendance?activityId=${activityId}`).then((r) => r.json()),
      ]);
      if (alRes.success) {
        setStudents(
          alRes.data
            .filter((x: { status: string; studentId?: { _id: string } }) => x.status === "active" && x.studentId)
            .map((x: { studentId: { _id: string; name: string; studentIdCode?: string } }) => ({
              studentId: x.studentId._id,
              name: x.studentId.name,
              code: x.studentId.studentIdCode,
            }))
        );
      }
      if (hRes.success) setSessions(hRes.data);
    } else if (mode === "academic" && batchId) {
      const [enRes, hRes] = await Promise.all([
        fetch(`/api/v1/course-enrollments?batchId=${batchId}&status=active`).then((r) => r.json()),
        fetch(`/api/v1/academic-attendance?batchId=${batchId}`).then((r) => r.json()),
      ]);
      if (enRes.success) {
        setStudents(
          enRes.data
            .filter((x: { studentId?: { _id: string } }) => x.studentId)
            .map((x: { rollNumber: string; studentId: { _id: string; name: string } }) => ({
              studentId: x.studentId._id,
              name: x.studentId.name,
              code: `Roll ${x.rollNumber}`,
            }))
        );
      }
      if (hRes.success) setSessions(hRes.data);
    } else {
      setStudents([]);
      setSessions([]);
    }
  }

  useEffect(() => {
    loadRosterAndHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, activityId, batchId]);

  async function handleSubmit(
    entries: Array<{ studentId: string; status: AttendanceStatus; remark?: string }>
  ) {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const url = mode === "activity" ? "/api/v1/activity-attendance" : "/api/v1/academic-attendance";
      const body =
        mode === "activity"
          ? { activityId, date, entries }
          : { batchId, ...(subjectId ? { subjectId } : {}), date, entries };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to submit attendance.");
        return;
      }
      setNotice(`Attendance submitted for ${data.data.count} student(s). Absence alerts queued.`);
      await loadRosterAndHistory();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditRecord(recordId: string) {
    const newStatus = window.prompt("New status (Present / Absent / Late / Excused):") as AttendanceStatus | null;
    if (!newStatus) return;
    const reason = window.prompt("Reason for change (required after 24 hours):") || "";
    const url = mode === "activity" ? "/api/v1/activity-attendance" : "/api/v1/academic-attendance";
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recordId, action: "edit", newStatus, reason }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Edit failed.");
      return;
    }
    setNotice(
      data.data.status === "pending_approval"
        ? "Edit >24h submitted for Admin approval."
        : "Attendance record updated."
    );
    await loadRosterAndHistory();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Mark Attendance</h1>
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {(["activity", "academic"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-md px-3 py-1 text-xs font-medium capitalize ${
                mode === m ? "bg-white shadow-sm" : "text-muted-foreground"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Select Group &amp; Date</CardTitle>
          <CardDescription>Blocks future dates, holidays, and duplicate submissions (FR-022)</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {mode === "activity" ? (
            <select value={activityId} onChange={(e) => setActivityId(e.target.value)} className="h-10 rounded-md border border-border bg-white px-3 text-sm">
              <option value="">Select Activity *</option>
              {activities.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
            </select>
          ) : (
            <>
              <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="h-10 rounded-md border border-border bg-white px-3 text-sm">
                <option value="">Select Batch *</option>
                {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
              </select>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="h-10 rounded-md border border-border bg-white px-3 text-sm">
                <option value="">Daily / Subject (Optional)</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
              </select>
            </>
          )}
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </CardContent>
      </Card>

      {students.length > 0 ? (
        <ActivityAttendanceSheet
          key={`${mode}-${activityId}-${batchId}`}
          students={students}
          allowExcused={mode === "academic"}
          submitting={submitting}
          onSubmit={handleSubmit}
        />
      ) : (
        <EmptyState title="Select an activity or batch with enrolled students" />
      )}

      {sessions.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Recent Submitted Sessions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {sessions.map((s) => (
              <div key={s._id} className="rounded border border-border p-3 text-sm space-y-2">
                <p className="font-medium">
                  {new Date(s.date).toLocaleDateString("en-GB")} — {s.activityId?.name || s.batchId?.name} {s.subjectId?.name ? `(${s.subjectId.name})` : ""}
                </p>
                <div className="space-y-1">
                  {s.records.map((r) => (
                    <div key={r._id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>{r.studentId?.name} ({r.studentId?.studentIdCode})</span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={r.status} />
                        {r.pendingEdit && (
                          <span className="text-amber-700">Pending → {r.pendingEdit.requestedStatus}</span>
                        )}
                        <Button size="sm" variant="outline" onClick={() => handleEditRecord(r._id)}>Edit</Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
