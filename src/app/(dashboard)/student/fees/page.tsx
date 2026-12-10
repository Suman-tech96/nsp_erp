"use client";

import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface FeeItem { _id: string; title: string; feeType: string; amount: number; paidAmount: number; dueDate: string; status: string }

export default function StudentFeesPage() {
  const { data: fees = [], loading } = useCachedFetch<FeeItem[]>("/api/v1/fees");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">My Fees &amp; Receipts</h1>
      {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : fees.length === 0 ? <EmptyState title="No fee records" /> : (
        <div className="space-y-3">
          {fees.map((f) => (
            <Card key={f._id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{f.title}</CardTitle>
                    <CardDescription className="capitalize">{f.feeType} fee • Due {new Date(f.dueDate).toLocaleDateString()}</CardDescription>
                  </div>
                  <StatusBadge status={f.status} />
                </div>
              </CardHeader>
              <CardContent className="text-sm">
                Paid: <strong>{f.paidAmount}</strong> / {f.amount}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
