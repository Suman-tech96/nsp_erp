"use client";

import { useMemo } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface DocItem { _id: string; title: string; category: string; fileName: string; externalUrl?: string; signedDownload?: { url: string } }

export default function StudentStudyMaterialsPage() {
  const { data: docs = [], loading } = useCachedFetch<DocItem[]>("/api/v1/documents", { staleTimeMs: 5_000 });
  const studyDocs = useMemo(() => docs.filter((d) => d.category !== "certificate"), [docs]);
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedDocs,
  } = usePagination(studyDocs, 10);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Study Materials &amp; Shared Files</h1>
      {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : pagedDocs.length === 0 ? <EmptyState title="No study materials shared yet" /> : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {pagedDocs.map((d) => (
            <Card key={d._id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{d.title}</CardTitle>
                    <CardDescription>{d.fileName}</CardDescription>
                  </div>
                  <Badge variant="outline">{d.category.replace("_", " ")}</Badge>
                </div>
              </CardHeader>
              <CardContent className="text-sm">
                <a
                  href={d.signedDownload?.url ? `${d.signedDownload.url}&redirect=1` : d.externalUrl || "#"}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-primary hover:underline"
                >
                  Download (Signed Link) →
                </a>
              </CardContent>
            </Card>
          ))}
          </div>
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
