"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";

export interface StudentSelectOption {
  _id: string;
  name: string;
  studentIdCode?: string;
  email?: string;
}

export function StudentSearchSelect({
  students,
  value,
  onChange,
  placeholder = "Search & select student (Name or Student ID)...",
  required = false,
  className = "",
}: {
  students: StudentSelectOption[];
  value: string;
  onChange: (studentId: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedStudent = useMemo(
    () => students.find((s) => s._id === value) || null,
    [students, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.studentIdCode || "").toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q)
    );
  }, [students, query]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const displayValue = open
    ? query
    : selectedStudent
      ? `${selectedStudent.name}${selectedStudent.studentIdCode ? ` (${selectedStudent.studentIdCode})` : ""}`
      : query;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-4 w-4 text-muted-foreground" />
        <input
          type="text"
          value={displayValue}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
            if (value) onChange("");
          }}
          placeholder={placeholder}
          aria-required={required}
          className="h-10 w-full rounded-md border border-border bg-white pl-8 pr-14 text-sm focus:border-primary focus:outline-none"
        />
        <div className="absolute right-2 flex items-center gap-1">
          {(value || query) && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setQuery("");
                setOpen(true);
              }}
              aria-label="Clear student selection"
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle student list"
            className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-border bg-white py-1 shadow-lg">
          {!required && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setQuery("");
                setOpen(false);
              }}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-muted-foreground hover:bg-muted"
            >
              <span>All Parents (no specific student)</span>
            </button>
          )}
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">No matching students found</div>
          ) : (
            filtered.map((s) => (
              <button
                key={s._id}
                type="button"
                onClick={() => {
                  onChange(s._id);
                  setQuery("");
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted ${
                  value === s._id ? "bg-primary/10 font-medium text-primary" : ""
                }`}
              >
                <span>{s.name}</span>
                {s.studentIdCode && (
                  <span className="font-mono text-xs text-muted-foreground">{s.studentIdCode}</span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
