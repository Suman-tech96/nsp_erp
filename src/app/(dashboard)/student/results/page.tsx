"use client";

import { useEffect, useState } from "react";
import { EmptyState } from "@/components/shared/empty-state";
import {
  ReportCardPreview,
  type ReportCardData,
} from "@/components/academic/report-card-preview";

export default function StudentResultsPage() {
  const [results, setResults] = useState<ReportCardData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/examinations/all/results/publish")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setResults(res.data);
        else setError(res.error?.message || "Results unavailable.");
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight print:hidden">My Results &amp; Report Cards</h1>
      {error ? (
        <div className="rounded bg-amber-50 p-3 text-sm text-amber-800">{error}</div>
      ) : loading ? (
        <p className="text-sm text-muted-foreground">Loading results...</p>
      ) : results.length === 0 ? (
        <EmptyState title="No published results yet" description="Unpublished marks remain hidden until Admin publishes." />
      ) : (
        <div className="space-y-6">
          {results.map((r) => (
            <ReportCardPreview key={r._id} result={r} />
          ))}
        </div>
      )}
    </div>
  );
}
