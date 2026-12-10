"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface ChildConsent {
  linkId: string;
  relation: string;
  consent?: { version: string; consentedAt: string; method: string };
  student: { name: string; studentIdCode: string; isMinor: boolean };
}

export default function ParentConsentPage() {
  const [children, setChildren] = useState<ChildConsent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/me/children")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setChildren(res.data.verified);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Guardian Consent (DPDP Rules 2025)</h1>
      <Card>
        <CardHeader>
          <CardTitle>Recorded Parental Consents</CardTitle>
          <CardDescription>
            Tracks consent version, timestamp, and method for students under 18 (FR-010).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : children.length === 0 ? (
            <EmptyState title="No verified children" />
          ) : (
            <div className="space-y-3">
              {children.map((c) => (
                <div key={c.linkId} className="flex flex-wrap items-center justify-between rounded border border-border p-3 text-sm">
                  <div>
                    <p className="font-medium">{c.student.name} ({c.student.studentIdCode})</p>
                    <p className="text-xs text-muted-foreground">
                      {c.consent
                        ? `Version ${c.consent.version} via ${c.consent.method} on ${new Date(c.consent.consentedAt).toLocaleString()}`
                        : "Consent not yet recorded"}
                    </p>
                  </div>
                  <StatusBadge status={c.consent ? "approved" : "pending"} />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
