"use client";

import { useCachedFetch } from "@/hooks/use-cached-fetch";
import type { SessionUser } from "@/types/auth";

export function useAuth() {
  const { data, loading, error, reload } = useCachedFetch<SessionUser>(
    "/api/v1/auth/me",
    { staleTimeMs: 60_000 }
  );

  return {
    user: data ?? null,
    loading,
    error,
    refresh: reload,
  };
}
