"use client";

import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";
import {
  ReportCardPreview,
  type ReportCardData,
} from "@/components/academic/report-card-preview";

export default function StudentResultsPage() {
  const {
    data: results = [],
    error,
    loading,
  } = useCachedFetch<ReportCardData[]>(
    "/api/v1/examinations/all/results/publish",
    { staleTimeMs: 5_000 }
  );

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedResults,
  } = usePagination(results, 10);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight print:hidden">My Results &amp; Report Cards</h1>
      {error ? (
        <div className="rounded bg-amber-50 p-3 text-sm text-amber-800">{error}</div>
      ) : loading ? (
        <p className="text-sm text-muted-foreground">Loading results...</p>
      ) : pagedResults.length === 0 ? (
        <EmptyState title="No published results yet" description="Unpublished marks remain hidden until Admin publishes." />
      ) : (
        <div className="space-y-6">
          {pagedResults.map((r) => (
            <ReportCardPreview key={r._id} result={r} />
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
