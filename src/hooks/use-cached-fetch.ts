"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { beginBlockingLoad } from "@/lib/utils/loading-tracker";

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

async function fetchJsonEnvelope<T>(url: string): Promise<T> {
  const existing = inFlightRequests.get(url);
  if (existing) return existing as Promise<T>;

  const promise = (async () => {
    const res = await fetch(url);
    const json = (await res.json()) as {
      success?: boolean;
      data?: T;
      error?: { message?: string };
    };
    if (!res.ok || json.success === false) {
      throw new Error(json.error?.message || `Request failed (${res.status})`);
    }
    const payload = (json.data !== undefined ? json.data : json) as T;
    responseCache.set(url, { data: payload, fetchedAt: Date.now() });
    return payload;
  })();

  inFlightRequests.set(url, promise);
  try {
    return await promise;
  } finally {
    inFlightRequests.delete(url);
  }
}

export function prefetchApi(url: string, staleTimeMs = 30_000): void {
  if (!url) return;
  const cached = responseCache.get(url);
  if (cached && Date.now() - cached.fetchedAt < staleTimeMs) {
    return;
  }
  void fetchJsonEnvelope(url).catch(() => {
    // Silent prefetch failure; page mount will retry and surface any error.
  });
}

export function invalidateApiCache(urlPrefix?: string): void {
  if (!urlPrefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(urlPrefix)) {
      responseCache.delete(key);
    }
  }
}

export interface UseCachedFetchOptions<T> {
  initialData?: T;
  staleTimeMs?: number;
  enabled?: boolean;
}

export function useCachedFetch<T>(
  url: string | null,
  options: UseCachedFetchOptions<T> = {}
) {
  const { initialData, staleTimeMs = 30_000, enabled = true } = options;
  const cached = url ? (responseCache.get(url) as CacheEntry<T> | undefined) : undefined;

  const [data, setData] = useState<T | undefined>(cached?.data ?? initialData);
  const [loading, setLoading] = useState<boolean>(Boolean(enabled && url && !cached));
  const [validating, setValidating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(
    async (force = false) => {
      if (!url || !enabled) return undefined;
      const entry = responseCache.get(url) as CacheEntry<T> | undefined;
      if (entry && mountedRef.current) {
        setData(entry.data);
        setLoading(false);
      }

      const isFresh = Boolean(entry && Date.now() - entry.fetchedAt < staleTimeMs);
      if (isFresh && !force) {
        return entry?.data;
      }

      if (!entry && mountedRef.current) setLoading(true);
      if (mountedRef.current) {
        setValidating(true);
        setError(null);
      }

      const endBlocking = !entry ? beginBlockingLoad() : null;
      try {
        const fresh = await fetchJsonEnvelope<T>(url);
        if (mountedRef.current) {
          setData(fresh);
        }
        return fresh;
      } catch (err) {
        if (mountedRef.current) {
          setError(err instanceof Error ? err.message : "Failed to load data.");
        }
        return undefined;
      } finally {
        endBlocking?.();
        if (mountedRef.current) {
          setLoading(false);
          setValidating(false);
        }
      }
    },
    [url, enabled, staleTimeMs]
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const mutate = useCallback(
    (updater: T | ((prev: T | undefined) => T)) => {
      setData((prev) => {
        const next =
          typeof updater === "function"
            ? (updater as (p: T | undefined) => T)(prev)
            : updater;
        if (url) {
          responseCache.set(url, { data: next, fetchedAt: Date.now() });
        }
        return next;
      });
    },
    [url]
  );

  const reload = useCallback(() => load(true), [load]);

  return {
    data,
    loading,
    validating,
    error,
    reload,
    mutate,
  };
}
