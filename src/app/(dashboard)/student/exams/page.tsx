"use client";

import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface ExamItem {
  _id: string;
  title: string;
  category: string;
  status: string;
  subjects: Array<{
    subjectId: { name: string; code: string };
    examDate: string;
    maxMarks: number;
    passingMarks: number;
  }>;
}

export default function StudentExamsPage() {
  const { data: exams = [], error, loading } = useCachedFetch<ExamItem[]>(
    "/api/v1/examinations",
    { staleTimeMs: 5_000 }
  );
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedExams,
  } = usePagination(exams, 10);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">My Examinations</h1>
      {error ? (
        <div className="rounded bg-amber-50 p-3 text-sm text-amber-800">{error}</div>
      ) : loading ? (
        <p className="text-sm text-muted-foreground">Loading exams...</p>
      ) : pagedExams.length === 0 ? (
        <EmptyState title="No examinations scheduled yet" />
      ) : (
        <div className="space-y-4">
          {pagedExams.map((ex) => (
            <Card key={ex._id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{ex.title}</CardTitle>
                    <CardDescription>{ex.category}</CardDescription>
                  </div>
                  <StatusBadge status={ex.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {ex.subjects.map((s) => (
                  <div key={s.subjectId.code} className="flex flex-wrap items-center justify-between rounded border p-2.5">
                    <span className="font-medium">{s.subjectId.name} ({s.subjectId.code})</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(s.examDate).toLocaleDateString("en-GB")} • Pass {s.passingMarks}/{s.maxMarks}
                    </span>
                  </div>
                ))}
              </CardContent>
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
