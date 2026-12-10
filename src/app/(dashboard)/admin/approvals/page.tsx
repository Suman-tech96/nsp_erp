"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface ExamItem {
  _id: string;
  title: string;
  subjects: Array<{ subjectId: { _id: string; name: string; code: string } }>;
}

interface MarkRow {
  _id: string;
  rollNumber: string;
  score: number;
  absent: boolean;
  status: string;
  studentId?: { name: string };
}

export default function AdminApprovalsPage() {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [examId, setExamId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [marks, setMarks] = useState<MarkRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/examinations")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setExams(res.data);
      });
  }, []);

  async function loadMarks() {
    if (!examId || !subjectId) {
      setMarks([]);
      return;
    }
    const res = await fetch(`/api/v1/examinations/${examId}/marks?subjectId=${subjectId}`);
    const data = await res.json();
    if (data.success) setMarks(data.data);
  }

  useEffect(() => {
    loadMarks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, subjectId]);

  async function handleReview(action: "approve" | "return") {
    setError(null);
    setNotice(null);
    const returnRemark =
      action === "return" ? window.prompt("Reason for returning marks to teacher:") || "Needs correction" : undefined;

    const res = await fetch(`/api/v1/examinations/${examId}/marks`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectId, action, returnRemark }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Action failed.");
      return;
    }
    setNotice(`Marks ${action === "approve" ? "approved" : "returned to teacher"} (${data.data.count} rows).`);
    await loadMarks();
  }

  const selectedExam = exams.find((e) => e._id === examId);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Admin Approvals Queue</h1>

      <div className="grid gap-3 sm:grid-cols-3 text-sm">
        <Link href="/admin/students" className="rounded-md border bg-white p-3 hover:bg-muted font-medium">
          Pending Student Admissions →
        </Link>
        <Link href="/admin/parents" className="rounded-md border bg-white p-3 hover:bg-muted font-medium">
          Parent-Child Link Verification →
        </Link>
        <Link href="/admin/attendance" className="rounded-md border bg-white p-3 hover:bg-muted font-medium">
          24h+ Attendance Edits &amp; Leaves →
        </Link>
      </div>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Submitted Marks Approval (Workflow 15)</CardTitle>
          <CardDescription>Approve or return submitted subject marks before publishing results</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <select value={examId} onChange={(e) => { setExamId(e.target.value); setSubjectId(""); }} className="h-10 rounded-md border border-border bg-white px-3 text-sm">
              <option value="">Select Exam *</option>
              {exams.map((ex) => <option key={ex._id} value={ex._id}>{ex.title}</option>)}
            </select>
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="h-10 rounded-md border border-border bg-white px-3 text-sm">
              <option value="">Select Subject *</option>
              {selectedExam?.subjects.map((s) => (
                <option key={s.subjectId._id} value={s.subjectId._id}>{s.subjectId.name}</option>
              ))}
            </select>
          </div>

          {marks.length === 0 ? (
            <EmptyState title="Select an exam and subject with entered marks" />
          ) : (
            <>
              <div className="space-y-1.5">
                {marks.map((m) => (
                  <div key={m._id} className="flex items-center justify-between rounded border p-2.5 text-sm">
                    <span>Roll {m.rollNumber} — {m.studentId?.name}: <strong>{m.absent ? "Absent" : m.score}</strong></span>
                    <StatusBadge status={m.status} />
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Button onClick={() => handleReview("approve")}>Approve Submitted Marks</Button>
                <Button variant="destructive" onClick={() => handleReview("return")}>Return to Teacher</Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
