"use client";

import { useState } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";
import { uploadFileToCloudinary } from "@/lib/storage/client-upload";

interface FeeItem {
  _id: string;
  title: string;
  feeType: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  status: string;
  paymentProof?: {
    screenshotUrl: string;
    transactionId?: string;
    submittedAmount?: number;
    submittedAt?: string;
    verificationStatus: "pending_verification" | "verified" | "rejected";
    rejectionReason?: string;
  };
}

interface PaymentConfig {
  institutionName: string;
  upiId: string;
  feeQrCodeUrl: string;
}

export default function StudentFeesPage() {
  const { data: fees = [], loading, reload } = useCachedFetch<FeeItem[]>("/api/v1/fees", { staleTimeMs: 0 });
  const { data: config } = useCachedFetch<PaymentConfig>("/api/v1/fees/payment-config");
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedFees,
  } = usePagination(fees, 10);

  const [proofFiles, setProofFiles] = useState<Record<string, File | null>>({});
  const [txIds, setTxIds] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmitProof(fee: FeeItem) {
    const file = proofFiles[fee._id];
    if (!file) {
      setError("Please select your payment confirmation screenshot first.");
      return;
    }
    setError(null);
    setMsg(null);
    setSubmittingId(fee._id);
    try {
      const uploaded = await uploadFileToCloudinary(file, "documents");
      const res = await fetch("/api/v1/fees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: fee._id,
          action: "submit_proof",
          screenshotUrl: uploaded.url,
          transactionId: txIds[fee._id] || undefined,
          submittedAmount: Math.max(1, fee.amount - fee.paidAmount),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setError(data.error?.message || "Failed to submit payment proof.");
        return;
      }
      setProofFiles((p) => ({ ...p, [fee._id]: null }));
      setTxIds((p) => ({ ...p, [fee._id]: "" }));
      setMsg("Payment confirmation screenshot submitted for Super Admin verification.");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload screenshot.");
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">My Fees &amp; Receipts</h1>

      {(config?.upiId || config?.feeQrCodeUrl) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Official Fee Payment Details (UPI / QR Scanner)</CardTitle>
            <CardDescription>
              Scan the QR code or pay to the UPI ID below, then upload your payment confirmation screenshot on your fee card.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-6">
            {config.feeQrCodeUrl && (
              <img
                src={config.feeQrCodeUrl}
                alt="Institution Fee QR Code"
                className="h-32 w-32 rounded border bg-white object-contain p-1"
              />
            )}
            <div className="space-y-1 text-sm">
              {config.upiId && (
                <p>
                  <span className="font-medium">UPI ID:</span>{" "}
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs">{config.upiId}</span>
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Status updates to <strong>Paid</strong> after Super Admin verifies your payment screenshot.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : pagedFees.length === 0 ? <EmptyState title="No fee records" /> : (
        <div className="space-y-3">
          {pagedFees.map((f) => (
            <Card key={f._id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle>{f.title}</CardTitle>
                    <CardDescription className="capitalize">
                      {f.feeType} fee • Due {new Date(f.dueDate).toLocaleDateString("en-GB")}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    {f.paymentProof?.verificationStatus && (() => {
                      const effStatus =
                        f.status === "paid" && f.paymentProof.verificationStatus === "pending_verification"
                          ? "verified"
                          : f.paymentProof.verificationStatus;
                      return (
                        <Badge
                          variant={
                            effStatus === "verified"
                              ? "success"
                              : effStatus === "rejected"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {effStatus === "pending_verification"
                            ? "Pending Super Admin Verification"
                            : effStatus}
                        </Badge>
                      );
                    })()}
                    <StatusBadge status={f.status} />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>
                  Paid: <strong>₹{f.paidAmount}</strong> / ₹{f.amount}
                </p>

                {f.paymentProof?.verificationStatus === "rejected" && f.paymentProof.rejectionReason && (
                  <p className="text-xs text-red-600">
                    Rejected reason: {f.paymentProof.rejectionReason}
                  </p>
                )}

                {f.paymentProof?.screenshotUrl && (
                  <a
                    href={f.paymentProof.screenshotUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs font-medium text-primary hover:underline"
                  >
                    View Submitted Screenshot →
                  </a>
                )}

                {f.status !== "paid" && f.paymentProof?.verificationStatus !== "pending_verification" && (
                  <div className="grid gap-2 rounded border bg-slate-50 p-3 sm:grid-cols-3">
                    <Input
                      type="file"
                      accept=".png,.jpg,.jpeg,.pdf"
                      onChange={(e) =>
                        setProofFiles((p) => ({ ...p, [f._id]: e.target.files?.[0] || null }))
                      }
                    />
                    <Input
                      placeholder="UTR / Transaction ID (optional)"
                      value={txIds[f._id] || ""}
                      onChange={(e) => setTxIds((p) => ({ ...p, [f._id]: e.target.value }))}
                    />
                    <Button
                      type="button"
                      disabled={submittingId === f._id}
                      onClick={() => handleSubmitProof(f)}
                    >
                      {submittingId === f._id ? "Uploading..." : "Upload Payment Screenshot"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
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
    </div>
  );
}
