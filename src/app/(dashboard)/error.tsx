"use client";

import { Button } from "@/components/ui/button";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="max-w-md space-y-2 rounded-lg border border-border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">Something went wrong loading this page</h2>
        <p className="text-sm text-muted-foreground">
          {error?.message || "A temporary error occurred while fetching data."}
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Button onClick={() => reset()}>Try Again</Button>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Reload Page
          </Button>
        </div>
      </div>
    </div>
  );
}
