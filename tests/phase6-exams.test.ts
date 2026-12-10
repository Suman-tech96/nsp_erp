import test from "node:test";
import assert from "node:assert/strict";
import { parseSpreadsheetBuffer } from "../src/lib/utils/csv-excel.ts";

function computeGrade(
  percentage: number,
  gradingScale: Array<{ grade: string; minPercentage: number }>
): string {
  const sorted = [...gradingScale].sort((a, b) => b.minPercentage - a.minPercentage);
  for (const rule of sorted) {
    if (percentage >= rule.minPercentage) return rule.grade;
  }
  return "F";
}

function validatePaperFile(fileName: string, sizeBytes: number): boolean {
  const lower = fileName.toLowerCase();
  const validExt = [".pdf", ".jpg", ".jpeg", ".png"].some((e) => lower.endsWith(e));
  return validExt && sizeBytes > 0 && sizeBytes <= 10 * 1024 * 1024;
}

test("Phase 6 Adjustable Grading Scale Computation", () => {
  const scale = [
    { grade: "A+", minPercentage: 90 },
    { grade: "A", minPercentage: 80 },
    { grade: "B", minPercentage: 70 },
    { grade: "F", minPercentage: 0 },
  ];
  assert.equal(computeGrade(92.5, scale), "A+");
  assert.equal(computeGrade(80, scale), "A");
  assert.equal(computeGrade(74, scale), "B");
  assert.equal(computeGrade(45, scale), "F");
});

test("Phase 6 Question Paper File Type & 10MB Size Guard", () => {
  assert.equal(validatePaperFile("midterm.pdf", 2048), true);
  assert.equal(validatePaperFile("diagram.PNG", 500_000), true);
  assert.equal(validatePaperFile("script.exe", 1024), false);
  assert.equal(validatePaperFile("huge.pdf", 11 * 1024 * 1024), false);
});

test("Phase 6 CSV Marks Import Parsing", () => {
  const csv = "rollNumber,score,absent\nR-001,88,false\nR-002,0,true";
  const rows = parseSpreadsheetBuffer(Buffer.from(csv, "utf8"));
  assert.equal(rows.length, 2);
  assert.equal(rows[0].rollnumber, "R-001");
  assert.equal(rows[0].score, "88");
  assert.equal(rows[1].absent, "true");
});
