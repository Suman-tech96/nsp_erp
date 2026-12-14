"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sidebar } from "@/components/layout/sidebar";
import { StudentTypeSwitcher } from "@/components/layout/student-type-switcher";
import { PageLoaderOverlay } from "@/components/shared/page-loader";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { useStudentMode } from "@/hooks/use-student-mode";
import { resolveNotificationHref } from "@/lib/notifications/links";
import { useBlockingLoading } from "@/lib/utils/loading-tracker";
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
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const fetchingFromDb = useBlockingLoading();
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNavigating(false);
  }, [pathname]);

  useEffect(() => {
    if (!navigating) return;
    const timer = setTimeout(() => setNavigating(false), 8000);
    return () => clearTimeout(timer);
  }, [navigating]);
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
    mutateNotifs([]);
    await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await reloadNotifs();
  }, [mutateNotifs, reloadNotifs]);

  const handleMarkOneRead = useCallback(
    async (id: string) => {
      mutateNotifs((prev) => (prev ?? []).filter((n) => n._id !== id));
      await fetch("/api/v1/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      await reloadNotifs();
    },
    [mutateNotifs, reloadNotifs]
  );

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
    <div className="flex h-screen overflow-hidden bg-background print:h-auto print:overflow-visible print:bg-white">
      {(navigating || loggingOut || fetchingFromDb) && (
        <PageLoaderOverlay
          message={
            loggingOut
              ? "Signing out..."
              : navigating
                ? "Loading page..."
                : "Loading data..."
          }
        />
      )}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:h-screen md:shrink-0 print:hidden">
        <Sidebar role={user.role} studentMode={mode} onNavigate={() => setNavigating(true)} />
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
              onNavigate={() => {
                setMobileOpen(false);
                setNavigating(true);
              }}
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
      <div className="flex flex-1 flex-col min-w-0 h-screen overflow-hidden print:h-auto print:overflow-visible">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-white px-4 md:px-6 print:hidden">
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
                      notifications.slice(0, 6).map((n) => {
                        const targetHref = resolveNotificationHref(n, user.role, pathname);
                        return (
                          <div
                            key={n._id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              setBellOpen(false);
                              setNavigating(true);
                              void handleMarkOneRead(n._id);
                              router.push(targetHref);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setBellOpen(false);
                                setNavigating(true);
                                void handleMarkOneRead(n._id);
                                router.push(targetHref);
                              }
                            }}
                            className={`cursor-pointer px-3 py-2.5 text-xs transition-colors hover:bg-muted/60 ${
                              n.read ? "bg-white" : "bg-primary/5"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-medium text-foreground">{n.title}</p>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleMarkOneRead(n._id);
                                }}
                                className="shrink-0 text-[10px] font-medium text-primary hover:underline"
                              >
                                Mark read
                              </button>
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-muted-foreground">{n.message}</p>
                            <p className="mt-1 text-[10px] text-muted-foreground">
                              {new Date(n.createdAt).toLocaleString("en-GB")}
                            </p>
                          </div>
                        );
                      })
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

        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 print:overflow-visible print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
