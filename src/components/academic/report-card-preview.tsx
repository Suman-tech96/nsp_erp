"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface ReportCardData {
  _id: string;
  rollNumber: string;
  version: number;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  passed: boolean;
  grade: string;
  publishedAt: string;
  examId?: { title: string; category: string };
  studentId?: { name: string; studentIdCode?: string };
  subjects: Array<{
    subjectName: string;
    subjectCode: string;
    maxMarks: number;
    passingMarks: number;
    score: number;
    absent: boolean;
    passed: boolean;
  }>;
}

export function ReportCardPreview({ result }: { result: ReportCardData }) {
  return (
    <Card className="print:border-none print:shadow-none">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>{result.examId?.title || "Report Card"}</CardTitle>
            <CardDescription>
              {result.studentId?.name} ({result.studentId?.studentIdCode}) • Roll: {result.rollNumber}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <Badge variant="outline">v{result.version}</Badge>
            <Badge variant={result.passed ? "success" : "danger"}>
              {result.passed ? "PASS" : "FAIL"} ({result.grade})
            </Badge>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              Print / Download PDF
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Subject</th>
                <th className="py-2 pr-3">Max</th>
                <th className="py-2 pr-3">Passing</th>
                <th className="py-2 pr-3">Obtained</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {result.subjects.map((s) => (
                <tr key={s.subjectCode}>
                  <td className="py-2 pr-3 font-medium">
                    {s.subjectName} <span className="text-xs text-muted-foreground">({s.subjectCode})</span>
                  </td>
                  <td className="py-2 pr-3">{s.maxMarks}</td>
                  <td className="py-2 pr-3">{s.passingMarks}</td>
                  <td className="py-2 pr-3 font-semibold">{s.absent ? "AB" : s.score}</td>
                  <td className="py-2">
                    <Badge variant={s.passed ? "success" : "danger"}>
                      {s.absent ? "Absent" : s.passed ? "Pass" : "Fail"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between rounded-md bg-muted/50 p-3 text-sm font-medium">
          <span>Total: {result.totalObtained} / {result.totalMax}</span>
          <span>Percentage: {result.percentage}%</span>
          <span>Grade: {result.grade}</span>
          <span>Published: {new Date(result.publishedAt).toLocaleDateString("en-GB")}</span>
        </div>
      </CardContent>
    </Card>
  );
}
