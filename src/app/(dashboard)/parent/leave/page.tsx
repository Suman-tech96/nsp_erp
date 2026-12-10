"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface ChildOption {
  student: { _id: string; name: string; studentIdCode: string };
}
interface LeaveItem {
  _id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
  studentId?: { name: string; studentIdCode: string };
}

export default function ParentLeavePage() {
  const [children, setChildren] = useState<ChildOption[]>([]);
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [studentId, setStudentId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadAll() {
    const [cRes, lRes] = await Promise.all([
      fetch("/api/v1/me/children").then((r) => r.json()),
      fetch("/api/v1/leave-requests").then((r) => r.json()),
    ]);
    if (cRes.success) setChildren(cRes.data.verified);
    if (lRes.success) setLeaves(lRes.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/v1/leave-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, fromDate, toDate, reason }),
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
          <CardTitle>Request Leave for Child</CardTitle>
          <CardDescription>Approved leave automatically marks academic attendance as Excused (Workflow 10)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select value={studentId} onChange={(e) => setStudentId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-3 text-sm">
              <option value="">Select Verified Child *</option>
              {children.map((c) => (
                <option key={c.student._id} value={c.student._id}>
                  {c.student.name} ({c.student.studentIdCode})
                </option>
              ))}
            </select>
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} required title="From Date" />
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} required title="To Date" />
            <Input placeholder="Reason *" value={reason} onChange={(e) => setReason(e.target.value)} required />
            <Button type="submit">Submit Leave Request</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Submitted Requests</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {leaves.length === 0 ? <EmptyState title="No leave requests submitted yet" /> : leaves.map((l) => (
            <div key={l._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm">
              <div>
                <p className="font-medium">{l.studentId?.name} ({l.studentId?.studentIdCode})</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(l.fromDate).toLocaleDateString()} – {new Date(l.toDate).toLocaleDateString()} | {l.reason}
                </p>
              </div>
              <StatusBadge status={l.status} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
