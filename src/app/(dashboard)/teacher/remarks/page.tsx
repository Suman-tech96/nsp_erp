"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";

interface RecordItem {
  _id: string;
  studentId?: { name: string; studentIdCode?: string };
  activityId?: { name: string; category: string };
  remark: string;
  achievement?: string;
  certificateTitle?: string;
  certificateNumber?: string;
  recordDate: string;
}

interface AllocationItem {
  _id: string;
  studentId?: { _id: string; name: string; studentIdCode?: string };
  activityId?: { _id: string; name: string };
  status: string;
}

export default function TeacherRemarksPage() {
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [allocations, setAllocations] = useState<AllocationItem[]>([]);
  const [selectedAlloc, setSelectedAlloc] = useState("");
  const [remark, setRemark] = useState("");
  const [achievement, setAchievement] = useState("");
  const [certificateTitle, setCertificateTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadAll() {
    const [rRes, aRes] = await Promise.all([
      fetch("/api/v1/participation"),
      fetch("/api/v1/activity-allocations"),
    ]);
    const [rData, aData] = await Promise.all([rRes.json(), aRes.json()]);
    if (rData.success) setRecords(rData.data);
    if (aData.success) setAllocations(aData.data.filter((x: AllocationItem) => x.status === "active"));
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const alloc = allocations.find((a) => a._id === selectedAlloc);
    if (!alloc?.studentId || !alloc?.activityId) return;

    const res = await fetch("/api/v1/participation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: alloc.studentId._id,
        activityId: alloc.activityId._id,
        remark,
        achievement,
        certificateTitle,
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to save remark.");
      return;
    }
    setRemark("");
    setAchievement("");
    setCertificateTitle("");
    setNotice("Participation remark saved.");
    await loadAll();
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this remark?")) return;
    const res = await fetch(`/api/v1/participation?id=${id}`, { method: "DELETE" });
    if ((await res.json()).success) await loadAll();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Activity Remarks &amp; Certificates</h1>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Record Participation Remark / Certificate</CardTitle>
          <CardDescription>FR-015: Instructor remarks, achievements, and certificates</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
            <select
              value={selectedAlloc}
              onChange={(e) => setSelectedAlloc(e.target.value)}
              required
              className="h-10 rounded-md border border-border bg-white px-3 text-sm"
            >
              <option value="">Select Allocated Student &amp; Activity *</option>
              {allocations.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.studentId?.name} ({a.studentId?.studentIdCode}) — {a.activityId?.name}
                </option>
              ))}
            </select>
            <Input placeholder="Instructor Remark *" value={remark} onChange={(e) => setRemark(e.target.value)} required />
            <Input placeholder="Achievement (optional)" value={achievement} onChange={(e) => setAchievement(e.target.value)} />
            <Input placeholder="Certificate Title (optional, auto-generates CERT ID)" value={certificateTitle} onChange={(e) => setCertificateTitle(e.target.value)} />
            <Button type="submit" className="sm:col-span-2 w-fit">Save Record</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recorded Remarks</CardTitle></CardHeader>
        <CardContent>
          {records.length === 0 ? <EmptyState title="No remarks recorded yet" /> : (
            <div className="space-y-2">
              {records.map((r) => (
                <div key={r._id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3 text-sm">
                  <div>
                    <p className="font-medium">{r.studentId?.name} — {r.activityId?.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Remark: {r.remark} {r.achievement ? `| Achievement: ${r.achievement}` : ""} {r.certificateNumber ? `| Cert: ${r.certificateNumber}` : ""}
                    </p>
                  </div>
                  <Button size="sm" variant="destructive" onClick={() => handleDelete(r._id)}>Delete</Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
