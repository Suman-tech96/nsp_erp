"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AttendanceStatus } from "@/db/models/daily-work/attendance-record.model";

export interface AttendanceRowStudent {
  studentId: string;
  name: string;
  code?: string;
}

export function ActivityAttendanceSheet({
  students,
  allowExcused = false,
  submitting = false,
  onSubmit,
}: {
  students: AttendanceRowStudent[];
  allowExcused?: boolean;
  submitting?: boolean;
  onSubmit: (
    entries: Array<{ studentId: string; status: AttendanceStatus; remark?: string }>
  ) => void;
}) {
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(() =>
    Object.fromEntries(students.map((s) => [s.studentId, "Present"]))
  );
  const [remarks, setRemarks] = useState<Record<string, string>>({});

  function markAll(status: AttendanceStatus) {
    setStatuses(Object.fromEntries(students.map((s) => [s.studentId, status])));
  }

  const options: AttendanceStatus[] = allowExcused
    ? ["Present", "Absent", "Late", "Excused"]
    : ["Present", "Absent", "Late"];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {students.length} student(s) • 1-click marking
        </p>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => markAll("Present")}>
            Mark All Present
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => markAll("Absent")}>
            Mark All Absent
          </Button>
        </div>
      </div>

      <div className="divide-y divide-border rounded-md border border-border bg-white">
        {students.map((s) => {
          const current = statuses[s.studentId] ?? "Present";
          return (
            <div
              key={s.studentId}
              className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-sm font-medium">{s.name}</p>
                {s.code && <p className="font-mono text-xs text-muted-foreground">{s.code}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex gap-1">
                  {options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setStatuses((prev) => ({ ...prev, [s.studentId]: opt }))
                      }
                      className={`rounded px-2.5 py-1 text-xs font-medium border transition-colors ${
                        current === opt
                          ? opt === "Present"
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : opt === "Absent"
                            ? "border-red-600 bg-red-600 text-white"
                            : opt === "Late"
                            ? "border-amber-500 bg-amber-500 text-white"
                            : "border-blue-600 bg-blue-600 text-white"
                          : "border-border bg-white text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                <Input
                  placeholder="Remark (optional)"
                  value={remarks[s.studentId] || ""}
                  onChange={(e) =>
                    setRemarks((prev) => ({ ...prev, [s.studentId]: e.target.value }))
                  }
                  className="h-8 w-40 text-xs"
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          disabled={submitting || students.length === 0}
          onClick={() =>
            onSubmit(
              students.map((s) => ({
                studentId: s.studentId,
                status: statuses[s.studentId] ?? "Present",
                remark: remarks[s.studentId],
              }))
            )
          }
        >
          {submitting ? "Submitting..." : "Submit Attendance"}
        </Button>
      </div>
    </div>
  );
}
