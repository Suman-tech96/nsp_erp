"use client";

import { Loader2 } from "lucide-react";

export function PageLoaderOverlay({ message = "Loading..." }: { message?: string }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/25 backdrop-blur-sm"
      role="status"
      aria-busy="true"
      aria-label={message}
    >
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-white/95 px-6 py-5 shadow-lg">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm font-medium text-foreground">{message}</p>
      </div>
    </div>
  );
}
