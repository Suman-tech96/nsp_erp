"use client";

import { useState } from "react";
import type { StudentType } from "@/types/auth";

export function useStudentMode(availableTypes: StudentType[]) {
  const defaultMode: StudentType = availableTypes.includes("course")
    ? "course"
    : "normal";
  const [mode, setMode] = useState<StudentType>(defaultMode);
  const canSwitch =
    availableTypes.includes("normal") && availableTypes.includes("course");

  return { mode, setMode, canSwitch };
}
