"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sidebar } from "@/components/layout/sidebar";
import { StudentTypeSwitcher } from "@/components/layout/student-type-switcher";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { useStudentMode } from "@/hooks/use-student-mode";
import type { NotifItem } from "@/components/shared/notifications-view";
import type { SessionUser } from "@/types/auth";

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const { mode, setMode, canSwitch } = useStudentMode(user.studentTypes);

  const { data: notifications = [], mutate: mutateNotifs, reload: reloadNotifs } =
    useCachedFetch<NotifItem[]>("/api/v1/notifications", { staleTimeMs: 15_000 });

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const notificationsHref =
    user.role === "normal_student" || user.role === "course_student"
      ? "/student/notifications"
      : "/notifications";

  useEffect(() => {
    if (!bellOpen) return;
    function handleOutside(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [bellOpen]);

  const handleMarkAllRead = useCallback(async () => {
    mutateNotifs((prev) => (prev ?? []).map((n) => ({ ...n, read: true })));
    await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await reloadNotifs();
  }, [mutateNotifs, reloadNotifs]);

  const handleLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }, [router]);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:h-screen md:shrink-0">
        <Sidebar role={user.role} studentMode={mode} />
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex h-full">
            <Sidebar
              role={user.role}
              studentMode={mode}
              onNavigate={() => setMobileOpen(false)}
            />
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="ml-2 mt-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-foreground shadow"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex flex-1 flex-col min-w-0 h-screen overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-white px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            {canSwitch && (
              <StudentTypeSwitcher mode={mode} onChange={setMode} />
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                aria-label={`Notifications (${unreadCount} unread)`}
                aria-expanded={bellOpen}
                onClick={() => {
                  setBellOpen((o) => !o);
                  void reloadNotifs();
                }}
                className="relative rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 z-50 mt-2 w-80 rounded-lg border border-border bg-white shadow-lg">
                  <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
                    <span className="text-sm font-semibold">
                      Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 divide-y divide-border overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-muted-foreground">
                        No notifications yet.
                      </p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <div
                          key={n._id}
                          className={`px-3 py-2.5 text-xs ${n.read ? "bg-white" : "bg-primary/5"}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium text-foreground">{n.title}</p>
                            {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-muted-foreground">{n.message}</p>
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {new Date(n.createdAt).toLocaleString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="border-t border-border px-3 py-2 text-center">
                    <Link
                      href={notificationsHref}
                      onClick={() => setBellOpen(false)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View all notifications →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium leading-none">{user.name}</p>
            </div>
            <Badge variant="outline" className="capitalize">
              {user.role.replace("_", " ")}
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
              aria-label="Log out"
            >
              <LogOut className="mr-1.5 h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
