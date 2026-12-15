"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";
import { trackBlockingLoad } from "@/lib/utils/loading-tracker";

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
  subjectId?: { _id: string; name: string; code: string } | string;
  studentId?: { name: string };
}

interface MarksQueueItem {
  key: string;
  examId: string;
  examTitle: string;
  subjectId: string;
  subjectName: string;
  count: number;
  status: string;
}

interface PendingDocItem {
  _id: string;
  title: string;
  category: string;
  fileName: string;
  audience: string;
  status: string;
  externalUrl?: string;
  signedDownload?: { url: string };
}

interface PendingLeaveItem {
  _id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
  reviewNote?: string;
  reviewedAt?: string;
  studentId?: { name: string; studentIdCode?: string };
}

export default function AdminApprovalsPage() {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [examId, setExamId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [marks, setMarks] = useState<MarkRow[]>([]);
  const [queueItems, setQueueItems] = useState<MarksQueueItem[]>([]);
  const [pendingDocs, setPendingDocs] = useState<PendingDocItem[]>([]);
  const [reviewedDocs, setReviewedDocs] = useState<PendingDocItem[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<PendingLeaveItem[]>([]);
  const [reviewedLeaves, setReviewedLeaves] = useState<PendingLeaveItem[]>([]);
  const [pendingCounts, setPendingCounts] = useState({
    students: 0,
    parentLinks: 0,
    leaves: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedQueue,
  } = usePagination(queueItems, 10);

  const {
    page: leavePage,
    setPage: setLeavePage,
    pageSize: leavePageSize,
    setPageSize: setLeavePageSize,
    totalItems: leaveTotalItems,
    totalPages: leaveTotalPages,
    paginatedItems: pagedReviewedLeaves,
  } = usePagination(reviewedLeaves, 10);

  const {
    page: docPage,
    setPage: setDocPage,
    pageSize: docPageSize,
    setPageSize: setDocPageSize,
    totalItems: docTotalItems,
    totalPages: docTotalPages,
    paginatedItems: pagedReviewedDocs,
  } = usePagination(reviewedDocs, 10);

  const loadQueueAndCounts = useCallback(async () => {
    await trackBlockingLoad(async () => {
      const [exRes, stuRes, linkRes, leaveRes, docsRes] = await Promise.all([
      fetch("/api/v1/examinations", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      fetch("/api/v1/students?admissionStatus=pending", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      fetch("/api/v1/parent-links?status=pending", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      fetch("/api/v1/leave-requests?status=pending", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      fetch("/api/v1/documents", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
    ]);

    const allDocs = Array.isArray(docsRes?.data) ? (docsRes.data as PendingDocItem[]) : [];
    setPendingDocs(allDocs.filter((d) => d.status === "Pending approval"));
    setReviewedDocs(allDocs.filter((d) => d.status !== "Pending approval"));

    const allLeaves = Array.isArray(leaveRes?.data) ? (leaveRes.data as PendingLeaveItem[]) : [];
    const pendingLeaveList = allLeaves.filter((l) => l.status === "pending");
    setPendingLeaves(pendingLeaveList);
    setReviewedLeaves(allLeaves.filter((l) => l.status !== "pending"));

    setPendingCounts({
      students: Array.isArray(stuRes?.data) ? stuRes.data.length : 0,
      parentLinks: Array.isArray(linkRes?.data) ? linkRes.data.length : 0,
      leaves: pendingLeaveList.length,
    });

    if (exRes?.success && Array.isArray(exRes.data)) {
      const examList: ExamItem[] = exRes.data;
      setExams(examList);

      const markArrays = await Promise.all(
        examList.map((ex) =>
          fetch(`/api/v1/examinations/${ex._id}/marks`, { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => ({ ex, rows: (d?.success && Array.isArray(d.data) ? d.data : []) as MarkRow[] }))
            .catch(() => ({ ex, rows: [] as MarkRow[] }))
        )
      );

      const items: MarksQueueItem[] = [];
      for (const { ex, rows } of markArrays) {
        const bySub = new Map<string, { name: string; rows: MarkRow[] }>();
        for (const r of rows) {
          const sObj = typeof r.subjectId === "object" ? r.subjectId : null;
          const sId = sObj?._id || String(r.subjectId || "");
          if (!sId) continue;
          const sName = sObj?.name || ex.subjects.find((s) => s.subjectId._id === sId)?.subjectId.name || "Subject";
          if (!bySub.has(sId)) bySub.set(sId, { name: sName, rows: [] });
          bySub.get(sId)!.rows.push(r);
        }
        for (const [sId, group] of bySub.entries()) {
          const statuses = group.rows.map((x) => x.status);
          const summaryStatus = statuses.includes("Submitted")
            ? "Submitted"
            : statuses.includes("Approved")
              ? "Approved"
              : statuses.includes("Published")
                ? "Published"
                : statuses[0] || "Draft";
          items.push({
            key: `${ex._id}:${sId}`,
            examId: ex._id,
            examTitle: ex.title,
            subjectId: sId,
            subjectName: group.name,
            count: group.rows.length,
            status: summaryStatus,
          });
        }
      }
      setQueueItems(items);
    }
    });
  }, []);

  useEffect(() => {
    loadQueueAndCounts();
  }, [loadQueueAndCounts]);

  const loadMarks = useCallback(async () => {
    if (!examId || !subjectId) {
      setMarks([]);
      return;
    }
    const res = await fetch(`/api/v1/examinations/${examId}/marks?subjectId=${subjectId}`, { cache: "no-store" });
    const data = await res.json();
    if (data.success) setMarks(data.data);
  }, [examId, subjectId]);

  useEffect(() => {
    loadMarks();
  }, [loadMarks]);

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
    setNotice(
      action === "approve"
        ? `Marks approved (${data.data.count} rows). Click "Publish Results" to make report cards visible to students.`
        : `Marks returned to teacher (${data.data.count} rows).`
    );
    await Promise.all([loadMarks(), loadQueueAndCounts()]);
  }

  async function handleApproveDoc(docId: string) {
    setError(null);
    setNotice(null);
    const res = await fetch("/api/v1/documents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: docId, status: "Published" }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to approve document.");
      return;
    }
    setNotice("Document approved and published to target audience.");
    await loadQueueAndCounts();
  }

  async function handleLeaveReview(id: string, status: "approved" | "rejected") {
    setError(null);
    setNotice(null);
    const reviewNote =
      window.prompt(
        status === "approved"
          ? "Optional approval note for student/parent:"
          : "Reason for rejecting leave request:"
      )?.trim() || (status === "rejected" ? "Rejected by Admin" : "Approved by Admin");

    const res = await fetch("/api/v1/leave-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, reviewNote }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to review leave request.");
      return;
    }
    setNotice(`Leave request ${status} and student notified.`);
    await loadQueueAndCounts();
  }

  async function handlePublishResults() {
    if (!examId) return;
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/v1/examinations/${examId}/results/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to publish results.");
      return;
    }
    setNotice(`Results published (v${data.data.version}, ${data.data.publishedCount} students). Students can now view them.`);
    await Promise.all([loadMarks(), loadQueueAndCounts()]);
  }

  const selectedExam = exams.find((e) => e._id === examId);
  const allPublished = marks.length > 0 && marks.every((m) => m.status === "Published");
  const allApprovedOrPublished =
    marks.length > 0 && marks.every((m) => m.status === "Approved" || m.status === "Published");
  const hasSubmitted = marks.some((m) => m.status === "Submitted");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Admin Approvals Queue</h1>

      <div className="grid gap-3 sm:grid-cols-3 text-sm">
        <Link href="/admin/students" className="rounded-md border bg-white p-3 hover:bg-muted font-medium flex items-center justify-between">
          <span>Pending Student Admissions →</span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{pendingCounts.students}</span>
        </Link>
        <Link href="/admin/parents" className="rounded-md border bg-white p-3 hover:bg-muted font-medium flex items-center justify-between">
          <span>Parent-Child Link Verification →</span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{pendingCounts.parentLinks}</span>
        </Link>
        <Link href="/admin/attendance" className="rounded-md border bg-white p-3 hover:bg-muted font-medium flex items-center justify-between">
          <span>24h+ Attendance Edits &amp; Leaves →</span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">{pendingCounts.leaves}</span>
        </Link>
      </div>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Pending Leave Requests</CardTitle>
          <CardDescription>Approve or reject student/parent leave requests with a review reason (notifies only that student &amp; parent)</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {pendingLeaves.length === 0 ? (
            <EmptyState title="No pending leave requests" />
          ) : (
            pendingLeaves.map((l) => (
              <div key={l._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 text-sm">
                <div>
                  <span className="font-medium">
                    {l.studentId?.name || "Student"} ({l.studentId?.studentIdCode || "-"})
                  </span>
                  <p className="text-xs text-muted-foreground">
                    {new Date(l.fromDate).toLocaleDateString("en-GB")} – {new Date(l.toDate).toLocaleDateString("en-GB")} • {l.reason}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={l.status} />
                  <Button size="sm" onClick={() => handleLeaveReview(l._id, "approved")}>Approve</Button>
                  <Button size="sm" variant="destructive" onClick={() => handleLeaveReview(l._id, "rejected")}>Reject</Button>
                </div>
              </div>
            ))
          )}
          {pagedReviewedLeaves.length > 0 && (
            <div className="space-y-2 border-t pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Reviewed Leave Requests
              </p>
              {pagedReviewedLeaves.map((l) => (
                <div key={l._id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50/80 p-2.5 text-sm">
                  <div>
                    <span className="font-medium">
                      {l.studentId?.name || "Student"} ({l.studentId?.studentIdCode || "-"})
                    </span>
                    <p className="text-xs text-muted-foreground">
                      {new Date(l.fromDate).toLocaleDateString("en-GB")} – {new Date(l.toDate).toLocaleDateString("en-GB")} • {l.reason}
                    </p>
                    {l.reviewNote && (
                      <p className="mt-0.5 text-xs font-medium text-slate-700">
                        Admin Note: {l.reviewNote}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={l.status} />
                    {l.reviewedAt && (
                      <span className="text-xs text-muted-foreground">
                        {new Date(l.reviewedAt).toLocaleDateString("en-GB")}
                      </span>
                    )}
                  </div>
                </div>
              ))}
              <PaginationControls
                page={leavePage}
                totalPages={leaveTotalPages}
                totalItems={leaveTotalItems}
                pageSize={leavePageSize}
                onPageChange={setLeavePage}
                onPageSizeChange={setLeavePageSize}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pending Document Uploads</CardTitle>
          <CardDescription>Teacher uploads stay hidden from students until Admin approves &amp; publishes</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {pendingDocs.length === 0 ? (
            <EmptyState title="No documents pending approval" />
          ) : (
            pendingDocs.map((d) => (
              <div key={d._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 text-sm">
                <div>
                  <span className="font-medium">{d.title}</span>{" "}
                  <span className="text-xs text-muted-foreground">({d.fileName} • Audience: {d.audience})</span>
                </div>
                <div className="flex items-center gap-2">
                  {d.externalUrl && (
                    <a
                      href={d.signedDownload?.url ? `${d.signedDownload.url}&redirect=1` : d.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      Open File
                    </a>
                  )}
                  <StatusBadge status={d.status} />
                  <Button size="sm" onClick={() => handleApproveDoc(d._id)}>Approve &amp; Publish</Button>
                </div>
              </div>
            ))
          )}
          {pagedReviewedDocs.length > 0 && (
            <div className="space-y-2 border-t pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Published &amp; Reviewed Documents
              </p>
              {pagedReviewedDocs.map((d) => (
                <div key={d._id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50/80 p-2.5 text-sm">
                  <div>
                    <span className="font-medium">{d.title}</span>{" "}
                    <span className="text-xs text-muted-foreground">({d.fileName} • Audience: {d.audience})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {d.externalUrl && (
                      <a
                        href={d.signedDownload?.url ? `${d.signedDownload.url}&redirect=1` : d.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Open File
                      </a>
                    )}
                    <StatusBadge status={d.status} />
                  </div>
                </div>
              ))}
              <PaginationControls
                page={docPage}
                totalPages={docTotalPages}
                totalItems={docTotalItems}
                pageSize={docPageSize}
                onPageChange={setDocPage}
                onPageSizeChange={setDocPageSize}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Submitted &amp; Reviewed Marks Overview</CardTitle>
          <CardDescription>Click Review on any exam subject below to inspect, approve, return, or publish</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {pagedQueue.length === 0 ? (
            <EmptyState title="No marks entries submitted yet" />
          ) : (
            <div className="space-y-2">
              {pagedQueue.map((item) => {
                const isSelected = examId === item.examId && subjectId === item.subjectId;
                return (
                  <div key={item.key} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 text-sm">
                    <div>
                      <span className="font-medium">{item.examTitle}</span> — {item.subjectName}{" "}
                      <span className="text-xs text-muted-foreground">({item.count} student(s))</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={item.status} />
                      <Button
                        size="sm"
                        variant={isSelected ? "primary" : "outline"}
                        onClick={() => {
                          if (isSelected) {
                            setExamId("");
                            setSubjectId("");
                          } else {
                            setExamId(item.examId);
                            setSubjectId(item.subjectId);
                          }
                        }}
                      >
                        {isSelected ? "Close" : "Review"}
                      </Button>
                    </div>
                  </div>
                );
              })}
              <PaginationControls
                page={page}
                totalPages={totalPages}
                totalItems={totalItems}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Submitted Marks Approval (Workflow 15)</CardTitle>
              <CardDescription>Approve or return submitted subject marks before publishing results</CardDescription>
            </div>
            {(examId || subjectId) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setExamId("");
                  setSubjectId("");
                }}
              >
                Close
              </Button>
            )}
          </div>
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
              {allPublished ? (
                <div className="rounded bg-slate-50 p-3 text-xs text-muted-foreground">
                  Results are <strong>Published</strong> and locked. Status cannot be changed here (use <strong>Reopen</strong> on the Exams page if a correction is required).
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => handleReview("approve")}
                    disabled={!hasSubmitted || allApprovedOrPublished}
                  >
                    {allApprovedOrPublished ? "Marks Approved" : "Approve Submitted Marks"}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => handleReview("return")}
                    disabled={marks.every((m) => m.status === "Draft" || m.status === "Returned")}
                  >
                    Return to Teacher
                  </Button>
                  {allApprovedOrPublished && (
                    <Button
                      variant="outline"
                      className="border-emerald-600 text-emerald-700 hover:bg-emerald-50"
                      onClick={handlePublishResults}
                    >
                      Publish Results
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
