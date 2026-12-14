"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";
import { trackBlockingLoad } from "@/lib/utils/loading-tracker";
import { uploadFileToCloudinary } from "@/lib/storage/client-upload";
import type { ReportCardData } from "@/components/academic/report-card-preview";

interface SessionItem { _id: string; name: string }
interface CourseItem { _id: string; name: string }
interface BatchItem { _id: string; name: string; courseId?: { _id: string }; sessionId?: { _id: string } }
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
    questionPaper?: { title: string; fileName: string; fileUrl?: string; releaseAt: string };
  }>;
}

const EXAM_CATEGORIES = ["Class Test", "Mid-Term", "Final", "Practical", "Other"] as const;

export function ExamManagementPanel({ mode }: { mode: "admin" | "teacher" }) {
  const isAdmin = mode === "admin";
  const [exams, setExams] = useState<ExamItem[]>([]);
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedExams,
  } = usePagination(exams, 10);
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

  const [qpExamId, setQpExamId] = useState("");
  const [qpSubjectId, setQpSubjectId] = useState("");
  const [qpTitle, setQpTitle] = useState("");
  const [qpFile, setQpFile] = useState<File | null>(null);
  const [qpUploading, setQpUploading] = useState(false);
  const [qpReleaseAt, setQpReleaseAt] = useState("");

  const [editExamId, setEditExamId] = useState<string | null>(null);
  const [editExamTitle, setEditExamTitle] = useState("");
  const [editExamCategory, setEditExamCategory] = useState("Mid-Term");
  const [editQpKey, setEditQpKey] = useState<string | null>(null);
  const [editQpTitle, setEditQpTitle] = useState("");
  const [editQpReleaseAt, setEditQpReleaseAt] = useState("");
  const [editQpFile, setEditQpFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [viewResultsExamId, setViewResultsExamId] = useState<string | null>(null);
  const [publishedResults, setPublishedResults] = useState<ReportCardData[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filteredBatches = useMemo(() => {
    return batches.filter((b) => {
      if (courseId && b.courseId?._id !== courseId) return false;
      if (sessionId && b.sessionId?._id && b.sessionId._id !== sessionId) return false;
      return true;
    });
  }, [batches, courseId, sessionId]);

  const filteredSubjects = useMemo(() => {
    if (!courseId) return subjects;
    return subjects.filter((s) => s.courseId?._id === courseId);
  }, [subjects, courseId]);

  const selectedQpExam = useMemo(
    () => exams.find((ex) => ex._id === qpExamId) || null,
    [exams, qpExamId]
  );

  const qpSubjects = useMemo(() => {
    if (!selectedQpExam) return subjects;
    return selectedQpExam.subjects.map((s) => s.subjectId).filter(Boolean);
  }, [selectedQpExam, subjects]);

  async function loadAll() {
    await trackBlockingLoad(async () => {
      const [ex, se, co, ba, su] = await Promise.all([
        fetch("/api/v1/examinations", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/v1/academic-sessions", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/v1/courses", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/v1/batches", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/v1/subjects", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (ex.success) setExams(ex.data);
      if (se.success) setSessions(se.data);
      if (co.success) setCourses(co.data);
      if (ba.success) setBatches(ba.data);
      if (su.success) setSubjects(su.data);
    });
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

  async function handleUpdateExam(examId: string) {
    setError(null);
    setNotice(null);
    setSavingEdit(true);
    try {
      const res = await fetch("/api/v1/examinations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: examId, title: editExamTitle, category: editExamCategory }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to update examination.");
        return;
      }
      setEditExamId(null);
      setNotice("Examination updated.");
      await loadAll();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleUpdatePaper(examId: string, subjectIdVal: string) {
    setError(null);
    setNotice(null);
    setSavingEdit(true);
    try {
      const payload: Record<string, string> = {
        subjectId: subjectIdVal,
        title: editQpTitle,
      };
      if (editQpReleaseAt) payload.releaseAt = editQpReleaseAt;
      if (editQpFile) {
        const uploaded = await uploadFileToCloudinary(editQpFile, "question-papers");
        payload.fileUrl = uploaded.url;
        payload.fileName = uploaded.fileName;
      }
      const res = await fetch(`/api/v1/examinations/${examId}/question-papers`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to update question paper.");
        return;
      }
      setEditQpKey(null);
      setEditQpFile(null);
      setNotice("Question paper updated.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update question paper.");
    } finally {
      setSavingEdit(false);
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">
          {isAdmin ? "Examinations & Result Publishing" : "Examinations & Question Papers"}
        </h1>
        {!isAdmin && (
          <Link
            href="/teacher/marks"
            className="rounded-md bg-primary px-3 py-2 text-xs font-medium text-white hover:bg-primary/90"
          >
            Enter Marks →
          </Link>
        )}
      </div>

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
              {EXAM_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select value={sessionId} onChange={(e) => setSessionId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Session *</option>
              {sessions.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <select
              value={courseId}
              onChange={(e) => {
                setCourseId(e.target.value);
                setBatchId("");
                setSubjectId("");
              }}
              required
              className="h-10 rounded-md border border-border bg-white px-2 text-sm"
            >
              <option value="">Select Course *</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            <select value={batchId} onChange={(e) => setBatchId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Batch *</option>
              {filteredBatches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Subject *</option>
              {filteredSubjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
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
            <select
              value={qpExamId}
              onChange={(e) => {
                setQpExamId(e.target.value);
                setQpSubjectId("");
              }}
              required
              className="h-10 rounded-md border border-border bg-white px-2 text-sm"
            >
              <option value="">Select Exam *</option>
              {exams.map((ex) => <option key={ex._id} value={ex._id}>{ex.title}</option>)}
            </select>
            <select value={qpSubjectId} onChange={(e) => setQpSubjectId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Subject *</option>
              {qpSubjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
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
          {pagedExams.length === 0 ? <EmptyState title="No examinations scheduled yet" /> : pagedExams.map((ex) => (
            <div key={ex._id} className="space-y-3 rounded border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{ex.title} ({ex.category})</p>
                  <p className="text-xs text-muted-foreground">
                    {ex.courseId?.name} • {ex.batchId?.name} • {ex.subjects.length} subject(s)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={ex.status} />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditExamId(ex._id);
                      setEditExamTitle(ex.title);
                      setEditExamCategory(ex.category);
                    }}
                  >
                    Edit
                  </Button>
                  {isAdmin && (
                    <Button size="sm" onClick={() => handlePublish(ex._id)}>Publish Results</Button>
                  )}
                  {ex.status === "published" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          if (viewResultsExamId === ex._id) {
                            setViewResultsExamId(null);
                            return;
                          }
                          setViewResultsExamId(ex._id);
                          setLoadingResults(true);
                          try {
                            const r = await fetch(`/api/v1/examinations/${ex._id}/results/publish`, { cache: "no-store" });
                            const d = await r.json();
                            if (d.success) setPublishedResults(d.data);
                          } finally {
                            setLoadingResults(false);
                          }
                        }}
                      >
                        {viewResultsExamId === ex._id ? "Hide Results" : "View Results"}
                      </Button>
                      {isAdmin && (
                        <Button size="sm" variant="outline" onClick={() => handleReopen(ex._id)}>Reopen</Button>
                      )}
                    </>
                  )}
                  {!isAdmin && (
                    <Link
                      href="/teacher/marks"
                      className="text-xs font-medium text-primary hover:underline px-1"
                    >
                      Enter Marks →
                    </Link>
                  )}
                  {isAdmin && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => window.confirm(`Delete exam ${ex.title}?`) && fetch(`/api/v1/examinations?id=${ex._id}`, { method: "DELETE" }).then(loadAll)}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </div>

              {viewResultsExamId === ex._id && (
                <div className="space-y-2 rounded border bg-emerald-50/40 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-900">
                    Published Results
                  </p>
                  {loadingResults ? (
                    <p className="text-xs text-muted-foreground">Loading results...</p>
                  ) : publishedResults.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No published results found for this examination.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b text-muted-foreground">
                          <tr>
                            <th className="py-1.5 pr-3">Student</th>
                            <th className="py-1.5 pr-3">Roll</th>
                            <th className="py-1.5 pr-3">Total</th>
                            <th className="py-1.5 pr-3">%</th>
                            <th className="py-1.5 pr-3">Grade</th>
                            <th className="py-1.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {publishedResults.map((r) => (
                            <tr key={r._id}>
                              <td className="py-1.5 pr-3 font-medium">
                                {r.studentId?.name} ({r.studentId?.studentIdCode})
                              </td>
                              <td className="py-1.5 pr-3 font-mono">{r.rollNumber}</td>
                              <td className="py-1.5 pr-3">{r.totalObtained} / {r.totalMax}</td>
                              <td className="py-1.5 pr-3">{r.percentage}%</td>
                              <td className="py-1.5 pr-3 font-semibold">{r.grade}</td>
                              <td className="py-1.5">{r.passed ? "PASS" : "FAIL"} (v{r.version})</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {editExamId === ex._id && (
                <div className="flex flex-wrap items-center gap-2 rounded bg-muted/50 p-2.5">
                  <Input
                    value={editExamTitle}
                    onChange={(e) => setEditExamTitle(e.target.value)}
                    placeholder="Exam Title"
                    className="max-w-xs"
                  />
                  <select
                    value={editExamCategory}
                    onChange={(e) => setEditExamCategory(e.target.value)}
                    className="h-10 rounded-md border border-border bg-white px-2 text-sm"
                  >
                    {EXAM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <Button size="sm" disabled={savingEdit} onClick={() => handleUpdateExam(ex._id)}>
                    {savingEdit ? "Saving..." : "Save Exam"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditExamId(null)}>Cancel</Button>
                </div>
              )}

              <div className="space-y-2 border-t pt-2">
                {ex.subjects.map((s) => {
                  const key = `${ex._id}:${s.subjectId._id}`;
                  return (
                    <div key={s.subjectId._id} className="space-y-2 rounded bg-slate-50/70 p-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-medium text-foreground">{s.subjectId.name} ({s.subjectId.code})</span>
                          <span className="ml-2 text-muted-foreground">
                            {new Date(s.examDate).toLocaleDateString("en-GB")} • Pass {s.passingMarks}/{s.maxMarks}
                          </span>
                        </div>
                        {s.questionPaper?.title ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-muted-foreground">
                              Paper: <strong>{s.questionPaper.title}</strong> ({s.questionPaper.fileName}) • Release {new Date(s.questionPaper.releaseAt).toLocaleString("en-GB")}
                            </span>
                            {s.questionPaper.fileUrl && (
                              <a
                                href={s.questionPaper.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-primary hover:underline"
                              >
                                View Paper
                              </a>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditQpKey(key);
                                setEditQpTitle(s.questionPaper?.title || "");
                                setEditQpReleaseAt(
                                  s.questionPaper?.releaseAt
                                    ? new Date(s.questionPaper.releaseAt).toISOString().slice(0, 16)
                                    : ""
                                );
                                setEditQpFile(null);
                              }}
                            >
                              Edit Paper
                            </Button>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No question paper uploaded</span>
                        )}
                      </div>

                      {editQpKey === key && (
                        <div className="grid gap-2 rounded border bg-white p-2.5 sm:grid-cols-4">
                          <Input
                            value={editQpTitle}
                            onChange={(e) => setEditQpTitle(e.target.value)}
                            placeholder="Paper Title"
                          />
                          <Input
                            type="datetime-local"
                            value={editQpReleaseAt}
                            onChange={(e) => setEditQpReleaseAt(e.target.value)}
                          />
                          <Input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={(e) => setEditQpFile(e.target.files?.[0] || null)}
                          />
                          <div className="flex items-center gap-2">
                            <Button size="sm" disabled={savingEdit} onClick={() => handleUpdatePaper(ex._id, s.subjectId._id)}>
                              {savingEdit ? "Saving..." : "Save Paper"}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditQpKey(null)}>Cancel</Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <PaginationControls
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </CardContent>
      </Card>
    </div>
  );
}
