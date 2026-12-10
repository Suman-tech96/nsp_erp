"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { uploadFileToCloudinary } from "@/lib/storage/client-upload";

interface SessionItem { _id: string; name: string }
interface CourseItem { _id: string; name: string }
interface BatchItem { _id: string; name: string; courseId?: { _id: string } }
interface SubjectItem { _id: string; name: string; code: string; courseId?: { _id: string }; maxMarks: number; passingMarks: number }
interface ExamItem {
  _id: string;
  title: string;
  category: string;
  status: string;
  courseId?: { name: string };
  batchId?: { name: string };
  subjects: Array<{
    subjectId: { _id: string; name: string; code: string };
    examDate: string;
    maxMarks: number;
    passingMarks: number;
    questionPaper?: { title: string; fileName: string; releaseAt: string };
  }>;
}

export default function AdminExamsPage() {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Mid-Term");
  const [sessionId, setSessionId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [batchId, setBatchId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [examDate, setExamDate] = useState("");
  const [maxMarks, setMaxMarks] = useState(100);
  const [passingMarks, setPassingMarks] = useState(35);

  // Question Paper upload state
  const [qpExamId, setQpExamId] = useState("");
  const [qpSubjectId, setQpSubjectId] = useState("");
  const [qpTitle, setQpTitle] = useState("");
  const [qpFile, setQpFile] = useState<File | null>(null);
  const [qpUploading, setQpUploading] = useState(false);
  const [qpReleaseAt, setQpReleaseAt] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadAll() {
    const [ex, se, co, ba, su] = await Promise.all([
      fetch("/api/v1/examinations").then((r) => r.json()),
      fetch("/api/v1/academic-sessions").then((r) => r.json()),
      fetch("/api/v1/courses").then((r) => r.json()),
      fetch("/api/v1/batches").then((r) => r.json()),
      fetch("/api/v1/subjects").then((r) => r.json()),
    ]);
    if (ex.success) setExams(ex.data);
    if (se.success) setSessions(se.data);
    if (co.success) setCourses(co.data);
    if (ba.success) setBatches(ba.data);
    if (su.success) setSubjects(su.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/v1/examinations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        category,
        sessionId,
        courseId,
        batchId,
        subjects: [
          {
            subjectId,
            examDate,
            maxMarks: Number(maxMarks),
            passingMarks: Number(passingMarks),
          },
        ],
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to create exam.");
      return;
    }
    setTitle("");
    setNotice("Examination scheduled and students notified.");
    await loadAll();
  }

  async function handleAttachPaper(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!qpFile) {
      setError("Please select a PDF, JPG, or PNG question paper file.");
      return;
    }
    setQpUploading(true);
    try {
      const uploaded = await uploadFileToCloudinary(qpFile, "question-papers");
      const res = await fetch(`/api/v1/examinations/${qpExamId}/question-papers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: qpSubjectId,
          title: qpTitle,
          fileName: uploaded.fileName,
          fileSizeBytes: uploaded.fileSizeBytes,
          fileUrl: uploaded.url,
          releaseAt: qpReleaseAt,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to upload question paper.");
        return;
      }
      setQpTitle("");
      setQpFile(null);
      setNotice("Question paper uploaded to Cloudinary (hidden from students until release time).");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload question paper.");
    } finally {
      setQpUploading(false);
    }
  }

  async function handlePublish(examId: string) {
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/v1/examinations/${examId}/results/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Publish failed.");
      return;
    }
    setNotice(`Results published (v${data.data.version}, ${data.data.publishedCount} students).`);
    await loadAll();
  }

  async function handleReopen(examId: string) {
    const reason = window.prompt("Reason for reopening published results:");
    if (!reason) return;
    const res = await fetch(`/api/v1/examinations/${examId}/results/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reopen", reason }),
    });
    const data = await res.json();
    if (data.success) {
      setNotice("Exam reopened for marks correction and re-approval.");
      await loadAll();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Examinations &amp; Result Publishing</h1>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Create Examination</CardTitle>
          <CardDescription>FR-025: Course students only; passing marks cannot exceed maximum marks</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateExam} className="grid gap-3 sm:grid-cols-3">
            <Input placeholder="Exam Title *" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              {["Class Test", "Mid-Term", "Final", "Practical", "Other"].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={sessionId} onChange={(e) => setSessionId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Session *</option>
              {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Course *</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Batch *</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Subject *</option>
              {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
            </select>
            <Input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} required title="Exam Date" />
            <Input type="number" min={1} placeholder="Max Marks" value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value))} required />
            <Input type="number" min={0} placeholder="Passing Marks" value={passingMarks} onChange={(e) => setPassingMarks(Number(e.target.value))} required />
            <Button type="submit" className="sm:col-span-3 w-fit">Schedule Exam</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Question Paper Release Scheduler</CardTitle>
          <CardDescription>FR-026: Hidden from students &amp; parents until release date/time</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAttachPaper} className="grid gap-3 sm:grid-cols-3">
            <select value={qpExamId} onChange={(e) => setQpExamId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Exam *</option>
              {exams.map((ex) => <option key={ex._id} value={ex._id}>{ex.title}</option>)}
            </select>
            <select value={qpSubjectId} onChange={(e) => setQpSubjectId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Subject *</option>
              {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <Input placeholder="Paper Title *" value={qpTitle} onChange={(e) => setQpTitle(e.target.value)} required />
            <Input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setQpFile(e.target.files?.[0] || null)}
              required
              className="sm:col-span-2"
            />
            <Input type="datetime-local" value={qpReleaseAt} onChange={(e) => setQpReleaseAt(e.target.value)} required title="Release At" />
            <Button type="submit" disabled={qpUploading} className="sm:col-span-3 w-fit">
              {qpUploading ? "Uploading to Cloudinary..." : "Upload & Schedule Paper"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Scheduled &amp; Published Examinations</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {exams.length === 0 ? <EmptyState title="No examinations scheduled yet" /> : exams.map((ex) => (
            <div key={ex._id} className="flex flex-wrap items-center justify-between gap-3 rounded border p-3 text-sm">
              <div>
                <p className="font-medium">{ex.title} ({ex.category})</p>
                <p className="text-xs text-muted-foreground">
                  {ex.courseId?.name} • {ex.batchId?.name} • {ex.subjects.length} subject(s)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={ex.status} />
                <Button size="sm" onClick={() => handlePublish(ex._id)}>Publish Results</Button>
                {ex.status === "published" && (
                  <Button size="sm" variant="outline" onClick={() => handleReopen(ex._id)}>Reopen</Button>
                )}
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => window.confirm(`Delete exam ${ex.title}?`) && fetch(`/api/v1/examinations?id=${ex._id}`, { method: "DELETE" }).then(loadAll)}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
