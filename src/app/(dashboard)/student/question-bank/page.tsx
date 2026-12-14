"use client";

import { useMemo } from "react";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { usePagination } from "@/hooks/use-pagination";

interface ExamWithPapers {
  _id: string;
  title: string;
  subjects: Array<{
    subjectId: { name: string; code: string };
    questionPaper?: {
      title: string;
      fileName?: string;
      fileUrl?: string;
      releaseAt: string;
      hidden?: boolean;
    };
  }>;
}

export default function StudentQuestionBankPage() {
  const { data: exams = [], error, loading } = useCachedFetch<ExamWithPapers[]>("/api/v1/examinations");

  const papers = useMemo(
    () =>
      exams.flatMap((ex) =>
        ex.subjects
          .filter((s) => s.questionPaper?.title)
          .map((s) => ({
            examTitle: ex.title,
            subjectName: s.subjectId.name,
            ...s.questionPaper!,
          }))
      ),
    [exams]
  );
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems: pagedPapers,
  } = usePagination(papers, 10);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Question Bank &amp; Released Papers</h1>
      {error ? (
        <div className="rounded bg-amber-50 p-3 text-sm text-amber-800">{error}</div>
      ) : loading ? (
        <p className="text-sm text-muted-foreground">Loading question papers...</p>
      ) : pagedPapers.length === 0 ? (
        <EmptyState title="No question papers released yet" description="Papers stay hidden until Admin release time (FR-026)." />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {pagedPapers.map((p, idx) => (
            <Card key={idx}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle>{p.title}</CardTitle>
                    <CardDescription>{p.examTitle} • {p.subjectName}</CardDescription>
                  </div>
                  <Badge variant={p.hidden ? "warning" : "success"}>
                    {p.hidden ? "Scheduled" : "Released"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="text-sm">
                {p.hidden ? (
                  <p className="text-xs text-muted-foreground">
                    Unlocks on {new Date(p.releaseAt).toLocaleString("en-GB")}
                  </p>
                ) : (
                  <a
                    href={p.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-primary hover:underline"
                  >
                    Download {p.fileName || "Question Paper"} →
                  </a>
                )}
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
