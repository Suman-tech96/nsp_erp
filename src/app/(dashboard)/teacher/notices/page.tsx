"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface NoticeItem { _id: string; title: string; body: string; category: string; audience: string; status: string }

export default function TeacherNoticesPage() {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("course_students");
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/notices").then((r) => r.json());
    if (res.success) setNotices(res.data);
  }
  useEffect(() => { load(); }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/v1/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, category: "Class test", audience, submitForApproval: true }),
    });
    if ((await res.json()).success) {
      setTitle("");
      setBody("");
      setMsg("Notice submitted for Admin approval.");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Draft Notices</h1>
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}
      <Card>
        <CardHeader>
          <CardTitle>Submit Notice for Admin Approval</CardTitle>
          <CardDescription>Workflow 17: Teachers draft notices; Admin approves &amp; publishes</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input placeholder="Title *" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <select value={audience} onChange={(e) => setAudience(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                <option value="course_students">Course Students</option>
                <option value="normal_students">Normal Students</option>
                <option value="parents">Parents</option>
                <option value="everyone">Everyone</option>
              </select>
            </div>
            <Input placeholder="Message *" value={body} onChange={(e) => setBody(e.target.value)} required />
            <Button type="submit">Submit for Approval</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Notices</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {notices.length === 0 ? <EmptyState title="No notices" /> : notices.map((n) => (
            <div key={n._id} className="flex items-center justify-between rounded border p-3 text-sm">
              <div><p className="font-medium">{n.title}</p><p className="text-xs text-muted-foreground">{n.body}</p></div>
              <StatusBadge status={n.status} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
