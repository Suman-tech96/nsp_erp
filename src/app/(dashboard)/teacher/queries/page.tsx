"use client";

import { useCallback } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface QueryItem {
  _id: string;
  subject: string;
  message: string;
  reply?: string;
  status: string;
  parentId?: { name: string };
  studentId?: { name: string; studentIdCode?: string };
}

export default function TeacherQueriesPage() {
  const { data: queries = [], reload } = useCachedFetch<QueryItem[]>("/api/v1/queries");
  const load = useCallback(() => reload(), [reload]);

  async function handleReply(id: string) {
    const reply = window.prompt("Enter your reply to the parent:");
    if (!reply) return;
    await fetch("/api/v1/queries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, reply, status: "answered" }),
    });
    await load();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Parent Queries</h1>
      <Card>
        <CardHeader><CardTitle>Assigned Parent Queries (FR-035)</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {queries.length === 0 ? <EmptyState title="No parent queries yet" /> : queries.map((q) => (
            <div key={q._id} className="rounded border p-3 text-sm space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium">{q.subject}</p>
                  <p className="text-xs text-muted-foreground">From {q.parentId?.name} re: {q.studentId?.name}</p>
                </div>
                <StatusBadge status={q.status} />
              </div>
              <p>{q.message}</p>
              {q.reply && <p className="rounded bg-muted p-2 text-xs">Reply: {q.reply}</p>}
              {q.status === "open" && (
                <Button size="sm" onClick={() => handleReply(q._id)}>Reply</Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
