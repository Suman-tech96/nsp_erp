"use client";

import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { invalidateApiCache, useCachedFetch } from "@/hooks/use-cached-fetch";
import { usePagination } from "@/hooks/use-pagination";
import { useAuth } from "@/hooks/use-auth";

interface ChildOption {
  student: { _id: string; name: string; studentIdCode: string };
}
interface LeaveItem {
  _id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
  reviewNote?: string;
  studentId?: { name: string; studentIdCode: string };
}

export default function StudentLeavePage() {
  const { user } = useAuth();
  const isParent = user?.role === "parent";

  const { data: childrenData } = useCachedFetch<{ verified: ChildOption[] }>(
    isParent ? "/api/v1/me/children" : null
  );
  const { data: myStudent } = useCachedFetch<{ _id: string; name: string; studentIdCode?: string }>(
    !isParent ? "/api/v1/students/me" : null
  );
  const { data: leaves = [], reload } = useCachedFetch<LeaveItem[]>("/api/v1/leave-requests", {
    staleTimeMs: 0,
  });
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedLeaves,
  } = usePagination(leaves, 10);

  const children = useMemo(() => childrenData?.verified ?? [], [childrenData]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const effectiveStudentId = isParent ? selectedStudentId : myStudent?._id || "";

  const loadAll = useCallback(async () => {
    invalidateApiCache("/api/v1/leave-requests");
    await reload();
  }, [reload]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!effectiveStudentId) {
      setError(isParent ? "Please select a child." : "Student profile not linked yet.");
      return;
    }
    const res = await fetch("/api/v1/leave-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: effectiveStudentId, fromDate, toDate, reason }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to submit leave request.");
      return;
    }
    setReason("");
    setNotice("Leave request submitted for Admin review.");
    await loadAll();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Leave Requests</h1>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Request Leave</CardTitle>
          <CardDescription>
            Approved leave automatically marks academic attendance as Excused (Workflow 10)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {isParent && (
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                required
                className="h-10 rounded-md border border-border bg-white px-3 text-sm"
              >
                <option value="">Select Verified Child *</option>
                {children.map((c) => (
                  <option key={c.student._id} value={c.student._id}>
                    {c.student.name} ({c.student.studentIdCode})
                  </option>
                ))}
              </select>
            )}
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} required title="From Date" />
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} required title="To Date" />
            <Input placeholder="Reason *" value={reason} onChange={(e) => setReason(e.target.value)} required />
            <Button type="submit">Submit Leave Request</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Leave History</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {pagedLeaves.length === 0 ? (
            <EmptyState title="No leave requests yet" />
          ) : (
            <>
              {pagedLeaves.map((l) => (
                <div key={l._id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3 text-sm">
                  <div>
                    <p className="font-medium">
                      {l.studentId?.name || myStudent?.name || "Student"} ({l.studentId?.studentIdCode || myStudent?.studentIdCode || "-"})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(l.fromDate).toLocaleDateString("en-GB")} → {new Date(l.toDate).toLocaleDateString("en-GB")} • {l.reason}
                    </p>
                    {l.reviewNote && (
                      <p className="mt-1 text-xs font-medium text-slate-700">
                        Admin Note: {l.reviewNote}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={l.status} />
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
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
