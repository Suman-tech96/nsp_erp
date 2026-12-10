"use client";

import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { useCachedFetch } from "@/hooks/use-cached-fetch";

export interface NotifItem {
  _id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export function NotificationsView() {
  const { data: items = [], loading, mutate, reload } = useCachedFetch<NotifItem[]>(
    "/api/v1/notifications",
    { staleTimeMs: 15_000 }
  );

  const markAllRead = useCallback(async () => {
    mutate((prev) => (prev ?? []).map((i) => ({ ...i, read: true })));
    await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await reload();
  }, [mutate, reload]);

  const markOneRead = useCallback(
    async (id: string) => {
      mutate((prev) => (prev ?? []).map((i) => (i._id === id ? { ...i, read: true } : i)));
      await fetch("/api/v1/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      await reload();
    },
    [mutate, reload]
  );

  const unreadCount = items.filter((i) => !i.read).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} unread notification(s)` : "All caught up"}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button size="sm" variant="outline" onClick={markAllRead}>
            Mark all read
          </Button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading...</p>
      ) : items.length === 0 ? (
        <EmptyState title="No notifications yet" />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card key={n._id} className={n.read ? "opacity-80" : "border-primary/40 bg-primary/5"}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{n.title}</CardTitle>
                    <CardDescription>{new Date(n.createdAt).toLocaleString()}</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={n.read ? "outline" : "default"}>
                      {n.type.replace(/_/g, " ")}
                    </Badge>
                    {!n.read && (
                      <Button size="sm" variant="ghost" onClick={() => markOneRead(n._id)}>
                        Mark read
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="text-sm">{n.message}</CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
