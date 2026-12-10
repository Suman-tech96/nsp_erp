"use client";

import { useCallback, useMemo, useState } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface StudentItem { _id: string; name: string; studentIdCode?: string; admissionStatus: string }
interface FeeItem {
  _id: string;
  title: string;
  feeType: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: string;
  studentId?: { name: string; studentIdCode?: string };
}

export default function AdminFeesPage() {
  const { data: fees = [], reload: reloadFees } = useCachedFetch<FeeItem[]>("/api/v1/fees");
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedFees,
  } = usePagination(fees, 10);
  const { data: allStudents = [] } = useCachedFetch<StudentItem[]>("/api/v1/students?limit=100");
  const students = useMemo(
    () => allStudents.filter((s) => s.admissionStatus === "approved"),
    [allStudents]
  );
  const [studentId, setStudentId] = useState("");
  const [feeType, setFeeType] = useState<"admission" | "course" | "activity">("course");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState(1000);
  const [dueDate, setDueDate] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => reloadFees(), [reloadFees]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/v1/fees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, feeType, title, amount: Number(amount), dueDate }),
    });
    if ((await res.json()).success) {
      setTitle("");
      setMsg("Fee record created.");
      await load();
    }
  }

  async function handleRecordPayment(fee: FeeItem) {
    const remaining = Math.max(0, fee.amount - fee.paidAmount);
    const val = window.prompt(`Enter payment amount (Due: ${remaining}):`, String(remaining));
    if (!val) return;
    const res = await fetch("/api/v1/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feeId: fee._id, amount: Number(val), method: "cash" }),
    });
    const data = await res.json();
    if (data.success) {
      setMsg(`Payment recorded! Receipt: ${data.data.payment.receiptNumber}`);
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Fees &amp; Payments (Optional)</h1>
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Create Fee / Instalment</CardTitle>
          <CardDescription>FR-036: Admission, course, and activity fees</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
            <select value={studentId} onChange={(e) => setStudentId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="">Select Student *</option>
              {students.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.studentIdCode})</option>)}
            </select>
            <select value={feeType} onChange={(e) => setFeeType(e.target.value as "admission" | "course" | "activity")} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
              <option value="course">Course Fee</option>
              <option value="activity">Activity Fee</option>
              <option value="admission">Admission Fee</option>
            </select>
            <Input placeholder="Title (e.g. Term 1 Fee) *" value={title} onChange={(e) => setTitle(e.target.value)} required />
            <Input type="number" min={1} placeholder="Amount" value={amount} onChange={(e) => setAmount(Number(e.target.value))} required />
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
            <Button type="submit">Assign Fee</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Fee Ledger</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {pagedFees.length === 0 ? <EmptyState title="No fee records yet" /> : pagedFees.map((f) => (
            <div key={f._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm">
              <div>
                <p className="font-medium">{f.studentId?.name} ({f.studentId?.studentIdCode}) — {f.title}</p>
                <p className="text-xs text-muted-foreground">
                  Paid: {f.paidAmount} / {f.amount} • Due: {new Date(f.dueDate).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={f.status} />
                {f.status !== "paid" && (
                  <Button size="sm" onClick={() => handleRecordPayment(f)}>Record Payment</Button>
                )}
                <Button size="sm" variant="destructive" onClick={() => fetch(`/api/v1/fees?id=${f._id}`, { method: "DELETE" }).then(load)}>Delete</Button>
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
