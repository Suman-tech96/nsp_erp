"use client";

import { useCallback } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface QueryItem {
  _id: string;
  subject: string;
  message: string;
  reply?: string;
  recipientRole: string;
  status: string;
  parentId?: { name: string };
  studentId?: { name: string; studentIdCode?: string };
  createdAt?: string;
}

export default function AdminQueriesPage() {
  const { data: queries = [], reload } = useCachedFetch<QueryItem[]>("/api/v1/queries", {
    staleTimeMs: 0,
  });
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedQueries,
  } = usePagination(queries, 10);

  const load = useCallback(() => reload(), [reload]);

  async function handleReply(id: string) {
    const reply = window.prompt("Enter your reply to the student / parent:");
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
      <h1 className="text-2xl font-bold tracking-tight">Student &amp; Parent Queries</h1>
      <Card>
        <CardHeader>
          <CardTitle>Queries Addressed to Your Role (FR-035)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {pagedQueries.length === 0 ? (
            <EmptyState title="No queries addressed to your role yet" />
          ) : (
            <>
              {pagedQueries.map((q) => (
                <div key={q._id} className="space-y-2 rounded border p-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{q.subject}</p>
                      <p className="text-xs text-muted-foreground">
                        Student: {q.studentId?.name || "-"} ({q.studentId?.studentIdCode || "-"})
                        {q.parentId?.name ? ` • Parent: ${q.parentId.name}` : ""}
                        {q.createdAt ? ` • ${new Date(q.createdAt).toLocaleString("en-GB")}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={q.status} />
                  </div>
                  <p>{q.message}</p>
                  {q.reply && (
                    <p className="rounded bg-muted p-2 text-xs">
                      <strong>Reply:</strong> {q.reply}
                    </p>
                  )}
                  {q.status === "open" && (
                    <Button size="sm" onClick={() => handleReply(q._id)}>
                      Reply
                    </Button>
                  )}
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
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
