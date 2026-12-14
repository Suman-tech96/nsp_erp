"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { invalidateApiCache, useCachedFetch } from "@/hooks/use-cached-fetch";
import { useAuth } from "@/hooks/use-auth";

interface ChildConsent {
  linkId: string;
  relation: string;
  consent?: { version: string; consentedAt: string; method: string };
  student: { _id: string; name: string; studentIdCode: string; isMinor: boolean };
}

export default function StudentConsentPage() {
  const { user } = useAuth();
  const isParent = user?.role === "parent";

  const { data: childrenData, loading: loadingChildren, reload } = useCachedFetch<{
    verified: ChildConsent[];
    pendingCount: number;
  }>(isParent ? "/api/v1/me/children" : null);

  const { data: myStudent, loading: loadingStudent } = useCachedFetch<{
    name: string;
    studentIdCode?: string;
    parentName?: string;
    parentEmail?: string;
    parentMobile?: string;
    parentAddress?: string;
    isMinor: boolean;
    guardianConsent?: { consented: boolean; version?: string; consentedAt?: string; method?: string };
  }>(!isParent ? "/api/v1/students/me" : null);

  const [studentIdCode, setStudentIdCode] = useState("");
  const [relation, setRelation] = useState<"father" | "mother" | "guardian">("father");
  const [consentChecked, setConsentChecked] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const children = childrenData?.verified ?? [];
  const loading = isParent ? loadingChildren : loadingStudent;

  async function handleRequestLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const res = await fetch("/api/v1/parent-links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentIdCode,
        relation,
        ...(consentChecked ? { consent: { version: "v1.0", method: "web_checkbox" } } : {}),
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Link request failed.");
      return;
    }
    setStudentIdCode("");
    setNotice("Link request submitted. Child records will appear once verified.");
    invalidateApiCache("/api/v1/me/children");
    await reload();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Guardian &amp; DPDP Consent</h1>

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      {isParent ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Link Additional Child by Student ID</CardTitle>
              <CardDescription>Request parent-child link with DPDP consent (FR-009, FR-010)</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRequestLink} className="grid gap-3 sm:grid-cols-3">
                <Input
                  placeholder="Student ID (e.g. stu-2026-0001) *"
                  value={studentIdCode}
                  onChange={(e) => setStudentIdCode(e.target.value)}
                  required
                />
                <select
                  value={relation}
                  onChange={(e) => setRelation(e.target.value as "father" | "mother" | "guardian")}
                  className="h-10 rounded-md border border-border bg-white px-3 text-sm"
                >
                  <option value="father">Father</option>
                  <option value="mother">Mother</option>
                  <option value="guardian">Guardian</option>
                </select>
                <Button type="submit">Request Link</Button>
                <label className="flex items-center gap-2 text-xs text-muted-foreground sm:col-span-3">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={(e) => setConsentChecked(e.target.checked)}
                  />
                  Record DPDP parental/guardian consent (v1.0) for this child
                </label>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recorded Parental Consents</CardTitle>
              <CardDescription>
                Tracks consent version, timestamp, and method for linked students (FR-010).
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
                            ? `Version ${c.consent.version} via ${c.consent.method} on ${new Date(c.consent.consentedAt).toLocaleString("en-GB")}`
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
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Guardian &amp; DPDP Consent Details</CardTitle>
            <CardDescription>Linked parent/guardian and consent record (FR-010)</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : !myStudent ? (
              <EmptyState title="Student profile not linked" />
            ) : (
              <>
                <p><span className="font-medium">Guardian Name:</span> {myStudent.parentName || "-"}</p>
                <p><span className="font-medium">Guardian Email:</span> {myStudent.parentEmail || "-"}</p>
                <p><span className="font-medium">Guardian Mobile:</span> {myStudent.parentMobile || "-"}</p>
                <p><span className="font-medium">Guardian Address:</span> {myStudent.parentAddress || "-"}</p>
                <div className="flex items-center gap-2 pt-2">
                  <span className="font-medium">DPDP Consent:</span>
                  <StatusBadge status={myStudent.guardianConsent?.consented ? "approved" : "pending"} />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
