"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { MarksEntryTable, type MarksEntryRow } from "@/components/academic/marks-entry-table";
import { trackBlockingLoad } from "@/lib/utils/loading-tracker";

interface ExamItem {
  _id: string;
  title: string;
  batchId?: { _id: string; name: string };
  subjects: Array<{
    subjectId: { _id: string; name: string; code: string };
    maxMarks: number;
  }>;
}

export default function TeacherMarksPage() {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [examId, setExamId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [rows, setRows] = useState<MarksEntryRow[]>([]);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void trackBlockingLoad(() =>
      fetch("/api/v1/examinations", { cache: "no-store" })
        .then((r) => r.json())
        .then((res) => {
          if (res.success) setExams(res.data);
        })
    );
  }, []);

  const selectedExam = exams.find((e) => e._id === examId);
  const selectedSub = selectedExam?.subjects.find((s) => s.subjectId._id === subjectId);

  async function loadRosterAndMarks() {
    if (!examId || !subjectId || !selectedExam?.batchId?._id) {
      setRows([]);
      return;
    }
    const [enRes, mRes] = await Promise.all([
      fetch(`/api/v1/course-enrollments?batchId=${selectedExam.batchId._id}&status=active`, { cache: "no-store" }).then((r) => r.json()),
      fetch(`/api/v1/examinations/${examId}/marks?subjectId=${subjectId}`, { cache: "no-store" }).then((r) => r.json()),
    ]);

    if (enRes.success) {
      const markList: Array<{
        studentId?: { _id: string };
        score: number;
        absent: boolean;
        status: string;
        locked: boolean;
        returnRemark?: string;
      }> = mRes.success ? mRes.data : [];

      const merged: MarksEntryRow[] = enRes.data
        .filter((e: { studentId?: { _id: string } }) => e.studentId)
        .map((e: { rollNumber: string; studentId: { _id: string; name: string } }) => {
          const existing = markList.find(
            (m) => String(m.studentId?._id || m.studentId) === e.studentId._id
          );
          return {
            studentId: e.studentId._id,
            name: e.studentId.name,
            rollNumber: e.rollNumber,
            score: existing?.score ?? 0,
            absent: existing?.absent ?? false,
            status: existing?.status ?? "Draft",
            locked: existing?.locked ?? false,
            returnRemark: existing?.returnRemark,
          };
        });
      setRows(merged);
    }
  }

  useEffect(() => {
    loadRosterAndMarks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, subjectId]);

  async function handleSaveDraft(
    entries: Array<{ studentId: string; rollNumber: string; score: number; absent: boolean }>
  ) {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/examinations/${examId}/marks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectId, entries }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to save marks.");
        return;
      }
      setNotice(`Saved ${data.data.saved} draft marks.`);
      await loadRosterAndMarks();
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(
    entries: Array<{ studentId: string; rollNumber: string; score: number; absent: boolean }>
  ) {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const unlockedEntries = entries.filter((e) => {
        const row = rows.find((r) => r.studentId === e.studentId);
        return !row?.locked;
      });
      if (unlockedEntries.length > 0) {
        const saveRes = await fetch(`/api/v1/examinations/${examId}/marks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subjectId, entries: unlockedEntries }),
        });
        const saveData = await saveRes.json();
        if (!saveData.success) {
          setError(saveData.error?.message || "Failed to save marks before submitting.");
          return;
        }
      }

      const res = await fetch(`/api/v1/examinations/${examId}/marks`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjectId, action: "submit" }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to submit marks.");
        return;
      }
      setNotice("Marks submitted and locked for Admin approval.");
      await loadRosterAndMarks();
    } finally {
      setSaving(false);
    }
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    if (!csvFile || !examId || !subjectId) return;
    setError(null);
    setNotice(null);
    const fd = new FormData();
    fd.append("file", csvFile);
    fd.append("subjectId", subjectId);
    const res = await fetch(`/api/v1/examinations/${examId}/marks`, { method: "POST", body: fd });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "CSV import failed.");
      return;
    }
    setNotice(`Imported ${data.data.imported}/${data.data.total} marks (${data.data.errors.length} errors).`);
    await loadRosterAndMarks();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Marks Entry &amp; Import</h1>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Select Examination &amp; Subject</CardTitle>
          <CardDescription>FR-027: Range 0..maxMarks, roll number validation, lock on submit</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <select value={examId} onChange={(e) => { setExamId(e.target.value); setSubjectId(""); }} className="h-10 rounded-md border border-border bg-white px-3 text-sm">
            <option value="">Select Exam *</option>
            {exams.map((ex) => <option key={ex._id} value={ex._id}>{ex.title} ({ex.batchId?.name})</option>)}
          </select>
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="h-10 rounded-md border border-border bg-white px-3 text-sm">
            <option value="">Select Subject *</option>
            {selectedExam?.subjects.map((s) => (
              <option key={s.subjectId._id} value={s.subjectId._id}>{s.subjectId.name} (Max {s.maxMarks})</option>
            ))}
          </select>
        </CardContent>
      </Card>

      {examId && subjectId && (
        <Card>
          <CardHeader>
            <CardTitle>Bulk CSV / Excel Marks Import</CardTitle>
            <CardDescription>Columns: <code>rollNumber, score, absent</code></CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCsvImport} className="flex flex-wrap items-center gap-3">
              <input type="file" accept=".csv,.xlsx,.xls" onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)} className="text-sm" />
              <Button type="submit" variant="outline" disabled={!csvFile}>Import Marks</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {rows.length > 0 ? (
        <MarksEntryTable
          key={`${examId}-${subjectId}`}
          rows={rows}
          maxMarks={selectedSub?.maxMarks ?? 100}
          saving={saving}
          onSaveDraft={handleSaveDraft}
          onSubmit={handleSubmit}
        />
      ) : (
        <EmptyState title="Select an exam and subject with enrolled students" />
      )}
    </div>
  );
}
