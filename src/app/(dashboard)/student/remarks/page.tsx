"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";

interface RemarkItem {
  _id: string;
  activityId?: { name: string; category: string };
  remark: string;
  achievement?: string;
  recordDate: string;
}

export default function StudentRemarksPage() {
  const [records, setRecords] = useState<RemarkItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/participation")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setRecords(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Participation History &amp; Remarks</h1>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading remarks...</p>
      ) : records.length === 0 ? (
        <EmptyState title="No participation remarks yet" />
      ) : (
        <div className="space-y-3">
          {records.map((r) => (
            <Card key={r._id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{r.activityId?.name}</CardTitle>
                    <CardDescription>{new Date(r.recordDate).toLocaleDateString("en-GB")}</CardDescription>
                  </div>
                  {r.activityId?.category && <Badge>{r.activityId.category}</Badge>}
                </div>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <p>{r.remark}</p>
                {r.achievement && <p className="text-xs font-medium text-emerald-700">Achievement: {r.achievement}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
