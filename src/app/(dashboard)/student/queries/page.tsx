"use client";

import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { invalidateApiCache, useCachedFetch } from "@/hooks/use-cached-fetch";
import { useAuth } from "@/hooks/use-auth";

interface ChildOption {
  student: { _id: string; name: string; studentIdCode: string };
}
interface QueryItem {
  _id: string;
  subject: string;
  message: string;
  reply?: string;
  recipientRole: string;
  status: string;
  studentId?: { name: string };
}

export default function StudentQueriesPage() {
  const { user } = useAuth();
  const isParent = user?.role === "parent";

  const { data: childrenData } = useCachedFetch<{ verified: ChildOption[] }>(
    isParent ? "/api/v1/me/children" : null
  );
  const { data: myStudent } = useCachedFetch<{ _id: string; name: string }>(
    !isParent ? "/api/v1/students/me" : null
  );
  const { data: queries = [], reload } = useCachedFetch<QueryItem[]>("/api/v1/queries");

  const children = useMemo(() => childrenData?.verified ?? [], [childrenData]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [recipientRole, setRecipientRole] = useState<"teacher" | "admin">("teacher");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const effectiveStudentId = isParent ? selectedStudentId : myStudent?._id || "";

  const load = useCallback(async () => {
    invalidateApiCache("/api/v1/queries");
    await reload();
  }, [reload]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    if (!effectiveStudentId) {
      setError(isParent ? "Please select a child." : "Student profile not linked yet.");
      return;
    }
    const res = await fetch("/api/v1/queries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: effectiveStudentId, recipientRole, subject, message }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to send query.");
      return;
    }
    setSubject("");
    setMessage("");
    setMsg("Query sent.");
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Teacher &amp; Admin Queries</h1>
      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Send Query to Teacher or Admin</CardTitle>
          <CardDescription>Structured Q&amp;A without open chat (FR-035)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
            {isParent && (
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                required
                className="h-10 rounded-md border border-border bg-white px-2 text-sm"
              >
                <option value="">Select Child *</option>
                {children.map((c) => (
                  <option key={c.student._id} value={c.student._id}>
                    {c.student.name}
                  </option>
                ))}
              </select>
            )}
            <select
              value={recipientRole}
              onChange={(e) => setRecipientRole(e.target.value as "teacher" | "admin")}
              className="h-10 rounded-md border border-border bg-white px-2 text-sm"
            >
              <option value="teacher">Teacher</option>
              <option value="admin">Admin</option>
            </select>
            <Input
              placeholder="Subject *"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              className="sm:col-span-2"
            />
            <Input
              placeholder="Your message *"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              className="sm:col-span-2"
            />
            <Button type="submit" className="w-fit">Send Query</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>My Queries</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {queries.length === 0 ? (
            <EmptyState title="No queries sent yet" />
          ) : (
            queries.map((q) => (
              <div key={q._id} className="rounded border p-3 text-sm space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {q.subject} ({q.studentId?.name || myStudent?.name || "Student"} → {q.recipientRole})
                  </span>
                  <StatusBadge status={q.status} />
                </div>
                <p>{q.message}</p>
                {q.reply && <p className="rounded bg-muted p-2 text-xs">Reply: {q.reply}</p>}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
