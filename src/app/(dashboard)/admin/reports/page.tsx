"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ReportPayload {
  type: string;
  generatedAt: string;
  rows: Array<{ Category: string; Count: number }>;
}

export default function AdminReportsPage() {
  const [type, setType] = useState<"normal" | "course" | "combined">("combined");
  const [report, setReport] = useState<ReportPayload | null>(null);

  async function loadReport(selectedType = type) {
    const res = await fetch(`/api/v1/reports?type=${selectedType}&format=json`).then((r) => r.json());
    if (res.success) setReport(res.data);
  }

  useEffect(() => {
    loadReport(type);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Reports &amp; Exports</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}>Print / PDF</Button>
          <a
            href={`/api/v1/reports?type=${type}&format=xlsx`}
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Download Excel (.xlsx)
          </a>
        </div>
      </div>

      <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit print:hidden">
        {(["normal", "course", "combined"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
              type === t ? "bg-white shadow-sm" : "text-muted-foreground"
            }`}
          >
            {t} Report
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="capitalize">{type} Institution Report</CardTitle>
          <CardDescription>
            FR-037–039 • Generated: {report ? new Date(report.generatedAt).toLocaleString() : "..."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border">
            {report?.rows.map((r) => (
              <div key={r.Category} className="flex items-center justify-between py-2.5 text-sm">
                <span>{r.Category}</span>
                <span className="font-semibold tabular-nums">{r.Count}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
