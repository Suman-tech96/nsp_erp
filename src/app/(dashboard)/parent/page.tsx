"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PieChartCard } from "@/components/shared/pie-chart-card";

interface VerifiedChild {
  linkId: string;
  relation: string;
  consent?: { version: string; consentedAt: string; method: string };
  student: {
    _id: string;
    name: string;
    studentIdCode: string;
    email: string;
    mobile?: string;
    address?: string;
    birthDate?: string;
    studentTypes: string[];
    admissionStatus: string;
    accountStatus: string;
    isMinor: boolean;
    guardianConsent?: { consented: boolean; version?: string };
  };
}

export default function ParentHomePage() {
  const [children, setChildren] = useState<VerifiedChild[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [studentIdCode, setStudentIdCode] = useState("");
  const [relation, setRelation] = useState<"father" | "mother" | "guardian">("father");
  const [consentChecked, setConsentChecked] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadChildren() {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/me/children");
      const data = await res.json();
      if (data.success) {
        setChildren(data.data.verified);
        setPendingCount(data.data.pendingCount);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadChildren();
  }, []);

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
        ...(consentChecked
          ? { consent: { version: "v1.0", method: "web_checkbox" } }
          : {}),
      }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Link request failed.");
      return;
    }
    setStudentIdCode("");
    setNotice("Link request submitted. Child records will appear once Admin verifies the relationship.");
    await loadChildren();
  }

  const normalOnlyCount = children.filter(
    (c) => c.student.studentTypes.includes("normal") && !c.student.studentTypes.includes("course")
  ).length;
  const courseOnlyCount = children.filter(
    (c) => c.student.studentTypes.includes("course") && !c.student.studentTypes.includes("normal")
  ).length;
  const bothCount = children.filter(
    (c) => c.student.studentTypes.includes("normal") && c.student.studentTypes.includes("course")
  ).length;
  const consentedCount = children.filter((c) => c.student.guardianConsent?.consented).length;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Parent Portal — Overview &amp; Children</h1>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Verified Children</CardDescription>
            <CardTitle className="text-2xl">{children.length}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Active linked students</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending Link Requests</CardDescription>
            <CardTitle className="text-2xl">{pendingCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Awaiting Admin verification</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>DPDP Consents</CardDescription>
            <CardTitle className="text-2xl">{consentedCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Recorded guardian consents</CardContent>
        </Card>
      </div>

      <PieChartCard
        title="Children Programme Overview"
        description="Distribution across Normal, Course, Dual-Type & Pending Links"
        slices={[
          { label: "Normal Only", value: normalOnlyCount, color: "#0ea5e9" },
          { label: "Course Only", value: courseOnlyCount, color: "#2563eb" },
          { label: "Both Types", value: bothCount, color: "#8b5cf6" },
          { label: "Pending Links", value: pendingCount, color: "#f59e0b" },
        ]}
      />

      {pendingCount > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          You have {pendingCount} pending child link request(s) awaiting Admin verification.
        </div>
      )}

      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Link Another Child</CardTitle>
          <CardDescription>Enter your child&apos;s approved Student ID (e.g. STU-2026-0001)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRequestLink} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                placeholder="Student ID (e.g. STU-2026-0001)"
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
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
              />
              I give DPDP guardian consent (v1.0) for my child&apos;s educational records.
            </label>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading verified children...</p>
      ) : children.length === 0 ? (
        <EmptyState
          title="No verified children linked"
          description="Request a link above or ask Admin to verify your relationship."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {children.map((c) => (
            <Card key={c.linkId}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle>{c.student.name}</CardTitle>
                    <CardDescription>
                      Student ID: <span className="font-mono">{c.student.studentIdCode}</span> | Relation:{" "}
                      <span className="capitalize">{c.relation}</span>
                    </CardDescription>
                  </div>
                  <StatusBadge status={c.student.accountStatus} />
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex flex-wrap gap-2">
                  {c.student.studentTypes.map((t) => (
                    <Badge key={t} className="capitalize">{t} Programme</Badge>
                  ))}
                  {c.student.isMinor && <Badge variant="outline">Minor (Under 18)</Badge>}
                </div>
                <div className="grid gap-1 text-xs text-muted-foreground">
                  <p><span className="font-medium text-foreground">Email:</span> {c.student.email}</p>
                  <p><span className="font-medium text-foreground">Address:</span> {c.student.address || "-"}</p>
                  {c.student.birthDate && (
                    <p><span className="font-medium text-foreground">Birth Date:</span> {new Date(c.student.birthDate).toLocaleDateString()}</p>
                  )}
                  <p>
                    <span className="font-medium text-foreground">DPDP Consent:</span>{" "}
                    {c.student.guardianConsent?.consented ? `Recorded (${c.student.guardianConsent.version || "v1.0"})` : "Pending"}
                  </p>
                </div>
                <div className="rounded-md bg-muted/50 p-2.5 text-xs text-muted-foreground">
                  Attendance, Activity Remarks, and Published Exam Results for {c.student.name} will display here as Phases 3–6 are enabled.
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
