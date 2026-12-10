"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";

interface CertItem {
  _id: string;
  activityId?: { name: string; category: string };
  certificateTitle?: string;
  certificateNumber?: string;
  issuedAt?: string;
}

export default function StudentCertificatesPage() {
  const [certs, setCerts] = useState<CertItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/participation")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          setCerts(res.data.filter((x: CertItem) => Boolean(x.certificateNumber)));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">My Certificates</h1>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading certificates...</p>
      ) : certs.length === 0 ? (
        <EmptyState title="No certificates issued yet" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {certs.map((c) => (
            <Card key={c._id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{c.certificateTitle}</CardTitle>
                    <CardDescription>{c.activityId?.name}</CardDescription>
                  </div>
                  <Badge variant="success">{c.certificateNumber}</Badge>
                </div>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Issued on {c.issuedAt ? new Date(c.issuedAt).toLocaleDateString() : "-"}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
