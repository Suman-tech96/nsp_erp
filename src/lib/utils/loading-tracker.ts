"use client";

import { useSyncExternalStore } from "react";

let activeCount = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function beginBlockingLoad(): () => void {
  activeCount += 1;
  emit();
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    activeCount = Math.max(0, activeCount - 1);
    emit();
  };
}

export async function trackBlockingLoad<T>(fn: () => Promise<T>): Promise<T> {
  const end = beginBlockingLoad();
  try {
    return await fn();
  } finally {
    end();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return activeCount > 0;
}

function getServerSnapshot(): boolean {
  return false;
}

export function useBlockingLoading(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
