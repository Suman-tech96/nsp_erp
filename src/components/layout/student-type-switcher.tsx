"use client";

import { cn } from "@/lib/utils/cn";
import type { StudentType } from "@/types/auth";

export function StudentTypeSwitcher({
  mode,
  onChange,
}: {
  mode: StudentType;
  onChange: (next: StudentType) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Student mode switcher"
      className="inline-flex rounded-lg border border-border bg-muted p-0.5"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === "normal"}
        onClick={() => onChange("normal")}
        className={cn(
          "rounded-md px-3 py-1 text-xs font-medium transition-colors",
          mode === "normal"
            ? "bg-white text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        Activities
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "course"}
        onClick={() => onChange("course")}
        className={cn(
          "rounded-md px-3 py-1 text-xs font-medium transition-colors",
          mode === "course"
            ? "bg-white text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        Academics
      </button>
    </div>
  );
}
