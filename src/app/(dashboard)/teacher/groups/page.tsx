"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";

interface AssignmentItem {
  _id: string;
  targetType: string;
  activityId?: { _id: string; name: string; category: string; capacity: number };
  startDate: string;
  status: string;
}

export default function TeacherGroupsPage() {
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/teacher-assignments")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setAssignments(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">My Assigned Groups</h1>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading groups...</p>
      ) : assignments.length === 0 ? (
        <EmptyState title="No assigned groups yet" description="Admin will assign you to activities or classes." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {assignments.map((a) => (
            <Card key={a._id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle>{a.activityId?.name || "Academic Group"}</CardTitle>
                    <CardDescription className="capitalize">
                      {a.targetType} {a.activityId?.category ? `• ${a.activityId.category}` : ""}
                    </CardDescription>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Assigned since {new Date(a.startDate).toLocaleDateString()}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
