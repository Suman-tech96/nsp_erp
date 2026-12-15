"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface HolidayItem { _id: string; date: string; title: string; description?: string }
interface PendingEditItem {
  _id: string;
  mode: string;
  date: string;
  status: string;
  studentId?: { name: string; studentIdCode?: string };
  pendingEdit?: { requestedStatus: string; reason: string };
}
interface LowAttendanceItem {
  student: { _id: string; name: string; studentIdCode?: string; email: string };
  total: number;
  attended: number;
  percentage: number;
  threshold: number;
}
interface LeaveItem {
  _id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
  reviewNote?: string;
  studentId?: { name: string; studentIdCode?: string };
  parentId?: { name: string };
}

export default function AdminAttendancePage() {
  const [tab, setTab] = useState<"holidays" | "edits" | "leaves" | "low">("holidays");
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [pendingEdits, setPendingEdits] = useState<PendingEditItem[]>([]);
  const [lowAttendance, setLowAttendance] = useState<LowAttendanceItem[]>([]);
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [threshold, setThreshold] = useState(75);

  const [hDate, setHDate] = useState("");
  const [hTitle, setHTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadAll() {
    const [hRes, eRes, lRes] = await Promise.all([
      fetch("/api/v1/holidays").then((r) => r.json()),
      fetch("/api/v1/attendance-pending-edits").then((r) => r.json()),
      fetch("/api/v1/leave-requests").then((r) => r.json()),
    ]);
    if (hRes.success) setHolidays(hRes.data);
    if (eRes.success) {
      setPendingEdits(eRes.data.pendingEdits);
      setLowAttendance(eRes.data.lowAttendance);
      setThreshold(eRes.data.threshold);
    }
    if (lRes.success) setLeaves(lRes.data);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/holidays", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: hDate, title: hTitle }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to add holiday.");
      return;
    }
    setHDate("");
    setHTitle("");
    setNotice("Holiday added.");
    await loadAll();
  }

  async function handleResolveEdit(item: PendingEditItem, action: "approve_edit" | "reject_edit") {
    const url = item.mode === "activity" ? "/api/v1/activity-attendance" : "/api/v1/academic-attendance";
    const res = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recordId: item._id, action }),
    });
    if ((await res.json()).success) {
      setNotice(`Edit ${action === "approve_edit" ? "approved" : "rejected"}.`);
      await loadAll();
    }
  }

  async function handleLeaveReview(id: string, status: "approved" | "rejected") {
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
    if ((await res.json()).success) {
      setNotice(`Leave request ${status} and student notified.`);
      await loadAll();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Attendance, Holidays &amp; Leave Management</h1>

      <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1 w-fit">
        {(["holidays", "edits", "leaves", "low"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
              tab === t ? "bg-white shadow-sm" : "text-muted-foreground"
            }`}
          >
            {t === "edits"
              ? `24h+ Edit Queue (${pendingEdits.length})`
              : t === "leaves"
                ? `Leaves (${leaves.filter((l) => l.status === "pending").length})`
                : t === "low"
                  ? `Low Attendance (<${threshold}%)`
                  : t}
          </button>
        ))}
      </div>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      {tab === "holidays" && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Add Holiday</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleAddHoliday} className="flex flex-wrap gap-3">
                <Input type="date" value={hDate} onChange={(e) => setHDate(e.target.value)} required className="w-44" />
                <Input placeholder="Holiday Title *" value={hTitle} onChange={(e) => setHTitle(e.target.value)} required className="w-64" />
                <Button type="submit">Add Holiday</Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Holiday Calendar</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {holidays.length === 0 ? <EmptyState title="No holidays configured" /> : holidays.map((h) => (
                <div key={h._id} className="flex items-center justify-between rounded border p-2.5 text-sm">
                  <span><span className="font-medium">{h.title}</span> — {new Date(h.date).toLocaleDateString("en-GB")}</span>
                  <Button size="sm" variant="destructive" onClick={() => fetch(`/api/v1/holidays?id=${h._id}`, { method: "DELETE" }).then(loadAll)}>Delete</Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "edits" && (
        <Card>
          <CardHeader>
            <CardTitle>24h+ Attendance Edit Approval Queue</CardTitle>
            <CardDescription>Shows old vs requested values and teacher reason</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingEdits.length === 0 ? <EmptyState title="No pending attendance edits" /> : pendingEdits.map((p) => (
              <div key={p._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm">
                <div>
                  <p className="font-medium">{p.studentId?.name} ({p.studentId?.studentIdCode}) — {new Date(p.date).toLocaleDateString("en-GB")}</p>
                  <p className="text-xs text-muted-foreground">
                    Old: <strong>{p.status}</strong> → Requested: <strong>{p.pendingEdit?.requestedStatus}</strong> | Reason: {p.pendingEdit?.reason}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => handleResolveEdit(p, "approve_edit")}>Approve</Button>
                  <Button size="sm" variant="destructive" onClick={() => handleResolveEdit(p, "reject_edit")}>Reject</Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "leaves" && (
        <Card>
          <CardHeader><CardTitle>Student &amp; Parent Leave Requests</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {leaves.length === 0 ? <EmptyState title="No leave requests" /> : leaves.map((l) => (
              <div key={l._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm">
                <div>
                  <p className="font-medium">{l.studentId?.name} ({l.studentId?.studentIdCode})</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(l.fromDate).toLocaleDateString("en-GB")} – {new Date(l.toDate).toLocaleDateString("en-GB")} | {l.reason}
                  </p>
                  {l.reviewNote && (
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      Admin Note: {l.reviewNote}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={l.status} />
                  {l.status === "pending" && (
                    <>
                      <Button size="sm" onClick={() => handleLeaveReview(l._id, "approved")}>Approve</Button>
                      <Button size="sm" variant="destructive" onClick={() => handleLeaveReview(l._id, "rejected")}>Reject</Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === "low" && (
        <Card>
          <CardHeader>
            <CardTitle>Low Attendance Monitor (&lt;{threshold}%)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {lowAttendance.length === 0 ? <EmptyState title="All students meet the attendance threshold" /> : lowAttendance.map((item) => (
              <div key={item.student._id} className="flex items-center justify-between rounded border border-red-200 bg-red-50/40 p-3 text-sm">
                <div>
                  <p className="font-medium">{item.student.name} ({item.student.studentIdCode})</p>
                  <p className="text-xs text-muted-foreground">{item.attended} / {item.total} sessions attended</p>
                </div>
                <span className="font-bold text-red-700">{item.percentage}%</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
