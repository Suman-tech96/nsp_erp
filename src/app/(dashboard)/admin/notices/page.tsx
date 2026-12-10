"use client";

import { useCallback, useState } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface NoticeItem {
  _id: string;
  title: string;
  body: string;
  category: string;
  audience: string;
  status: string;
  readBy?: unknown[];
  createdAt: string;
}

export default function AdminNoticesPage() {
  const { data: notices = [], reload } = useCachedFetch<NoticeItem[]>("/api/v1/notices");
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedNotices,
  } = usePagination(notices, 10);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("General");
  const [audience, setAudience] = useState("everyone");
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(() => reload(), [reload]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    const res = await fetch("/api/v1/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, category, audience }),
    });
    const data = await res.json();
    if (!data.success) {
      setError(data.error?.message || "Failed to publish notice.");
      return;
    }
    setTitle("");
    setBody("");
    setMsg("Notice published.");
    await load();
  }

  async function handleAction(id: string, action: "approve" | "archive") {
    await fetch("/api/v1/notices", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Notices Management</h1>
      {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {msg && <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <Card>
        <CardHeader>
          <CardTitle>Create &amp; Target Notice</CardTitle>
          <CardDescription>FR-030 / FR-031: Targeted audiences &amp; read receipts</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input placeholder="Notice Title *" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                {["General", "Activity", "Class test", "Exam", "Holiday", "Meeting", "Academic", "Administrative"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select value={audience} onChange={(e) => setAudience(e.target.value)} className="h-10 rounded-md border border-border bg-white px-2 text-sm">
                <option value="everyone">Everyone</option>
                <option value="normal_students">Normal Students</option>
                <option value="course_students">Course Students</option>
                <option value="parents">Parents</option>
                <option value="teachers">Teachers</option>
                <option value="staff">Staff</option>
              </select>
            </div>
            <Input placeholder="Notice Message *" value={body} onChange={(e) => setBody(e.target.value)} required />
            <Button type="submit">Publish Notice</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>All Notices</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {pagedNotices.length === 0 ? <EmptyState title="No notices yet" /> : pagedNotices.map((n) => (
            <div key={n._id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-sm">
              <div>
                <p className="font-medium">{n.title} <Badge variant="outline">{n.category}</Badge></p>
                <p className="text-xs text-muted-foreground">{n.body} • Audience: {n.audience} • Reads: {n.readBy?.length ?? 0}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={n.status} />
                {n.status === "Pending approval" && (
                  <Button size="sm" onClick={() => handleAction(n._id, "approve")}>Approve</Button>
                )}
                {n.status !== "Archived" && (
                  <Button size="sm" variant="outline" onClick={() => handleAction(n._id, "archive")}>Archive</Button>
                )}
                <Button size="sm" variant="destructive" onClick={() => fetch(`/api/v1/notices?id=${n._id}`, { method: "DELETE" }).then(load)}>Delete</Button>
              </div>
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
