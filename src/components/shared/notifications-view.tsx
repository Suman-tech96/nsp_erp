"use client";

import { useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { resolveNotificationHref } from "@/lib/notifications/links";

export interface NotifItem {
  _id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  meta?: Record<string, unknown>;
  createdAt: string;
}

export function NotificationsView() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: items = [], loading, mutate, reload } = useCachedFetch<NotifItem[]>(
    "/api/v1/notifications",
    { staleTimeMs: 15_000 }
  );

  const markAllRead = useCallback(async () => {
    mutate([]);
    await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await reload();
  }, [mutate, reload]);

  const markOneRead = useCallback(
    async (id: string) => {
      mutate((prev) => (prev ?? []).filter((i) => i._id !== id));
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
          {items.map((n) => {
            const targetHref = resolveNotificationHref(n, undefined, pathname);
            return (
              <Card
                key={n._id}
                onClick={() => {
                  void markOneRead(n._id);
                  router.push(targetHref);
                }}
                className={`cursor-pointer transition-colors hover:bg-muted/40 ${
                  n.read ? "opacity-80" : "border-primary/40 bg-primary/5"
                }`}
              >
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{n.title}</CardTitle>
                      <CardDescription>{new Date(n.createdAt).toLocaleString("en-GB")}</CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={n.read ? "outline" : "default"}>
                        {n.type.replace(/_/g, " ")}
                      </Badge>
                      {!n.read && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            void markOneRead(n._id);
                          }}
                        >
                          Mark read
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{n.message}</span>
                  <span className="text-xs font-medium text-primary">Open →</span>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
