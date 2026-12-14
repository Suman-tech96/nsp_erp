"use client";

import { useEffect, useRef } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface NoticeItem { _id: string; title: string; body: string; category: string; createdAt: string }

export default function StudentNoticesPage() {
  const { data: notices = [], loading } = useCachedFetch<NoticeItem[]>("/api/v1/notices");
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedNotices,
  } = usePagination(notices, 10);
  const markedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const n of notices) {
      if (markedRef.current.has(n._id)) continue;
      markedRef.current.add(n._id);
      fetch("/api/v1/notices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: n._id, action: "mark_read" }),
      }).catch(() => {});
    }
  }, [notices]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Notices</h1>
      {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : pagedNotices.length === 0 ? <EmptyState title="No notices yet" /> : (
        <div className="space-y-3">
          {pagedNotices.map((n) => (
            <Card key={n._id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{n.title}</CardTitle>
                    <CardDescription>{new Date(n.createdAt).toLocaleDateString("en-GB")}</CardDescription>
                  </div>
                  <Badge>{n.category}</Badge>
                </div>
              </CardHeader>
              <CardContent className="text-sm">{n.body}</CardContent>
            </Card>
          ))}
          <PaginationControls
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </div>
      )}
    </div>
  );
}
