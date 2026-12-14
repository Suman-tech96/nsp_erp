"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";

export interface MarksEntryRow {
  studentId: string;
  name: string;
  rollNumber: string;
  score: number;
  absent: boolean;
  status?: string;
  locked?: boolean;
  returnRemark?: string;
}

export function MarksEntryTable({
  rows,
  maxMarks,
  saving = false,
  onSaveDraft,
  onSubmit,
}: {
  rows: MarksEntryRow[];
  maxMarks: number;
  saving?: boolean;
  onSaveDraft: (entries: Array<{ studentId: string; rollNumber: string; score: number; absent: boolean }>) => void;
  onSubmit: (entries: Array<{ studentId: string; rollNumber: string; score: number; absent: boolean }>) => void;
}) {
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(rows.map((r) => [r.studentId, r.score]))
  );
  const [absents, setAbsents] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(rows.map((r) => [r.studentId, r.absent]))
  );

  useEffect(() => {
    setScores(Object.fromEntries(rows.map((r) => [r.studentId, r.score])));
    setAbsents(Object.fromEntries(rows.map((r) => [r.studentId, r.absent])));
  }, [rows]);

  const allLocked = rows.length > 0 && rows.every((r) => r.locked);
  const buildEntries = () =>
    rows.map((r) => ({
      studentId: r.studentId,
      rollNumber: r.rollNumber,
      score: absents[r.studentId] ? 0 : scores[r.studentId] ?? 0,
      absent: absents[r.studentId] ?? false,
    }));

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-md border border-border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">Roll No</th>
              <th className="p-3">Student</th>
              <th className="p-3">Score (0–{maxMarks})</th>
              <th className="p-3">Absent</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => {
              const isAbsent = absents[r.studentId] ?? false;
              return (
                <tr key={r.studentId}>
                  <td className="p-3 font-mono text-xs">{r.rollNumber}</td>
                  <td className="p-3">
                    <p className="font-medium">{r.name}</p>
                    {r.returnRemark && (
                      <p className="text-xs text-red-600">Returned: {r.returnRemark}</p>
                    )}
                  </td>
                  <td className="p-3">
                    <Input
                      type="number"
                      min={0}
                      max={maxMarks}
                      disabled={r.locked || isAbsent}
                      value={isAbsent ? 0 : scores[r.studentId] ?? 0}
                      onChange={(e) =>
                        setScores((prev) => ({
                          ...prev,
                          [r.studentId]: Number(e.target.value),
                        }))
                      }
                      className="h-8 w-24"
                    />
                  </td>
                  <td className="p-3">
                    <input
                      type="checkbox"
                      disabled={r.locked}
                      checked={isAbsent}
                      onChange={(e) =>
                        setAbsents((prev) => ({
                          ...prev,
                          [r.studentId]: e.target.checked,
                        }))
                      }
                    />
                  </td>
                  <td className="p-3">
                    <StatusBadge status={r.status || "Draft"} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={saving || allLocked}
          onClick={() => onSaveDraft(buildEntries())}
        >
          {saving ? "Saving..." : "Save Draft"}
        </Button>
        <Button
          type="button"
          disabled={saving || allLocked}
          onClick={() => onSubmit(buildEntries())}
        >
          {allLocked ? "Submitted & Locked" : saving ? "Submitting..." : "Submit & Lock Marks"}
        </Button>
      </div>
    </div>
  );
}
