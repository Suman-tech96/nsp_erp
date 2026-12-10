"use client";

import { useCallback, useState } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface ChildOption { student: { _id: string; name: string; studentIdCode: string } }
interface QueryItem { _id: string; subject: string; message: string; reply?: string; recipientRole: string; status: string; studentId?: { name: string } }

export default function ParentQueriesPage() {
  const { data: childrenData } = useCachedFetch<{ verified: ChildOption[] }>("/api/v1/me/children");
  const { data: queries = [], reload: reloadQueries } = useCachedFetch<QueryItem[]>("/api/v1/queries");
  const children = childrenData?.verified ?? [];
  const [studentId, setStudentId] = useState("");
  const [recipientRole, setRecipientRole] = useState<"teacher" | "admin">("teacher");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => reloadQueries(), [reloadQueries]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/v1/queries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, recipientRole, subject, message }),
    });
    if ((await res.json()).success) {
      setSubject("");
      setMessage("");
      setMsg("Query sent.");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Parent Queries</h1>
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Send Query to Teacher or Admin</CardTitle>
          <CardDescription>FR-035: Structured query (no open chat)</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <select value={studentId} onChange={(e) => setStudentId(e.target.value)} required className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                <option value="">Select Child *</option>
                {children.map((c) => <option key={c.student._id} value={c.student._id}>{c.student.name}</option>)}
              </select>
              <select value={recipientRole} onChange={(e) => setRecipientRole(e.target.value as "teacher" | "admin")} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                <option value="teacher">Child&apos;s Teacher</option>
                <option value="admin">Institution Admin</option>
              </select>
              <Input placeholder="Subject *" value={subject} onChange={(e) => setSubject(e.target.value)} required />
            </div>
            <Input placeholder="Your Query *" value={message} onChange={(e) => setMessage(e.target.value)} required />
            <Button type="submit">Send Query</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>My Queries</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {queries.length === 0 ? <EmptyState title="No queries yet" /> : queries.map((q) => (
            <div key={q._id} className="rounded border p-3 text-sm space-y-1">
              <div className="flex items-center justify-between">
                <p className="font-medium">{q.subject} ({q.studentId?.name})</p>
                <StatusBadge status={q.status} />
              </div>
              <p className="text-muted-foreground">{q.message}</p>
              {q.reply && <p className="rounded bg-emerald-50 p-2 text-xs text-emerald-800">Reply: {q.reply}</p>}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
