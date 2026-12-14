"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
  paymentProof?: {
    screenshotUrl: string;
    transactionId?: string;
    submittedAmount?: number;
    submittedAt?: string;
    verificationStatus: "pending_verification" | "verified" | "rejected";
    rejectionReason?: string;
  };
}

export default function AdminFeesPage() {
  const { data: fees = [], reload: reloadFees } = useCachedFetch<FeeItem[]>("/api/v1/fees", { staleTimeMs: 0 });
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
  const [userRole, setUserRole] = useState("");
  const [studentId, setStudentId] = useState("");
  const [feeType, setFeeType] = useState<"admission" | "course" | "activity">("course");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState(1000);
  const [dueDate, setDueDate] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isSuperAdmin = userRole === "super_admin";

  useEffect(() => {
    fetch("/api/v1/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res.data?.user?.role) setUserRole(res.data.user.role);
      })
      .catch(() => {});
  }, []);

  const load = useCallback(() => reloadFees(), [reloadFees]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const res = await fetch("/api/v1/fees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, feeType, title, amount: Number(amount), dueDate }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to create fee.");
      return;
    }
    setTitle("");
    setMsg("Fee record created and parent/student notified with UPI ID & QR payment details.");
    await load();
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

  async function handleVerifyProof(fee: FeeItem, decision: "verify_payment" | "reject_payment") {
    setMsg(null);
    setError(null);
    const reason =
      decision === "reject_payment"
        ? window.prompt("Reason for rejecting payment screenshot:") || "Invalid or unclear screenshot"
        : undefined;

    const res = await fetch("/api/v1/fees", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: fee._id, action: decision, reason }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Verification action failed.");
      return;
    }
    setMsg(
      decision === "verify_payment"
        ? `Payment verified by Super Admin! Fee marked as paid.`
        : "Payment screenshot rejected and student/parent notified."
    );
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Fees &amp; Payments</h1>
      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Create Fee / Instalment</CardTitle>
          <CardDescription>FR-036: Sends UPI ID &amp; QR details to student and parent</CardDescription>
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
        <CardHeader><CardTitle>Fee Ledger &amp; Payment Verification</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {pagedFees.length === 0 ? <EmptyState title="No fee records yet" /> : pagedFees.map((f) => (
            <div key={f._id} className="space-y-2 rounded border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{f.studentId?.name} ({f.studentId?.studentIdCode}) — {f.title}</p>
                  <p className="text-xs text-muted-foreground">
                    Paid: ₹{f.paidAmount} / ₹{f.amount} • Due: {new Date(f.dueDate).toLocaleDateString("en-GB")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={f.status} />
                  {f.status !== "paid" && (
                    <Button size="sm" variant="outline" onClick={() => handleRecordPayment(f)}>Record Cash</Button>
                  )}
                  {f.status !== "paid" && f.paidAmount === 0 && (
                    <Button size="sm" variant="destructive" onClick={() => fetch(`/api/v1/fees?id=${f._id}`, { method: "DELETE" }).then(load)}>Delete</Button>
                  )}
                </div>
              </div>

              {f.paymentProof?.screenshotUrl && (() => {
                const effectiveVerificationStatus =
                  f.status === "paid" && f.paymentProof.verificationStatus === "pending_verification"
                    ? "verified"
                    : f.paymentProof.verificationStatus;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 p-2.5 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">Payment Screenshot:</span>
                        <Badge
                          variant={
                            effectiveVerificationStatus === "verified"
                              ? "success"
                              : effectiveVerificationStatus === "rejected"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {effectiveVerificationStatus.replace("_", " ")}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">
                        Amount: ₹{f.paymentProof.submittedAmount ?? f.amount}
                        {f.paymentProof.transactionId ? ` • UTR/Ref: ${f.paymentProof.transactionId}` : ""}
                        {f.paymentProof.submittedAt
                          ? ` • Submitted: ${new Date(f.paymentProof.submittedAt).toLocaleString("en-GB")}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={f.paymentProof.screenshotUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-primary hover:underline"
                      >
                        View Screenshot
                      </a>
                      {effectiveVerificationStatus === "pending_verification" &&
                        (isSuperAdmin ? (
                          <>
                            <Button size="sm" onClick={() => handleVerifyProof(f, "verify_payment")}>
                              Verify &amp; Mark Paid
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleVerifyProof(f, "reject_payment")}
                            >
                              Reject
                            </Button>
                          </>
                        ) : (
                          <span className="text-amber-700 font-medium">
                            Super Admin verification required
                          </span>
                        ))}
                    </div>
                  </div>
                );
              })()}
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
