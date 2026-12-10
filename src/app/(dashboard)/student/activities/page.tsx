"use client";

import { useEffect, useState } from "react";
import { ActivityCard } from "@/components/activity/activity-card";
import { EmptyState } from "@/components/shared/empty-state";

interface AllocationItem {
  _id: string;
  status: string;
  activityId?: {
    _id: string;
    name: string;
    category: string;
    capacity: number;
    description?: string;
  };
}

export default function StudentActivitiesPage() {
  const [allocations, setAllocations] = useState<AllocationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/v1/activity-allocations")
      .then((r) => r.json())
      .then((res) => {
        if (res.success) setAllocations(res.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">My Activities</h1>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading activities...</p>
      ) : allocations.length === 0 ? (
        <EmptyState title="No activities allocated yet" description="Contact Admin for activity allocation." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {allocations.map((a) =>
            a.activityId ? (
              <ActivityCard
                key={a._id}
                name={a.activityId.name}
                category={a.activityId.category}
                description={a.activityId.description}
                capacity={a.activityId.capacity}
                status={a.status}
              />
            ) : null
          )}
        </div>
      )}
    </div>
  );
}
