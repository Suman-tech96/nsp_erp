"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChartCard } from "@/components/shared/pie-chart-card";
import { BarChartCard } from "@/components/shared/bar-chart-card";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { usePagination } from "@/hooks/use-pagination";

interface ReportPayload {
  type: "normal" | "course" | "combined";
  institutionName: string;
  referenceId: string;
  generatedAt: string;
  generatedBy: { name: string; role: string };
  summary: {
    normalStudents: number;
    courseStudents: number;
    dualStudents: number;
    pendingStudents: number;
    teachers: number;
    parents: number;
    activities: number;
    courses: number;
    resultsCount: number;
    passRate: number;
    averagePercentage: number;
    totalBilled: number;
    totalPaid: number;
    pendingFees: number;
    totalAttendance: number;
    presentCount: number;
    absentCount: number;
    lateCount: number;
    excusedCount: number;
    attendanceRate: number;
    attendanceRows: Array<{ Mode: string; Status: string; Count: number }>;
    gradeDistribution: Array<{ grade: string; count: number }>;
    paymentHistory: Array<{
      _id: string;
      receiptNumber: string;
      studentName: string;
      studentIdCode: string;
      feeTitle: string;
      feeType: string;
      amount: number;
      method: string;
      transactionId: string;
      paidAt: string;
    }>;
  };
  rows: Array<{ Category: string; Count: number }>;
}

export default function AdminReportsPage() {
  const [type, setType] = useState<"normal" | "course" | "combined">("combined");
  const { data: report, error } = useCachedFetch<ReportPayload>(
    `/api/v1/reports?type=${type}&format=json`,
    { staleTimeMs: 5_000 }
  );

  const s = report?.summary;
  const {
    page: payPage,
    setPage: setPayPage,
    pageSize: payPageSize,
    setPageSize: setPayPageSize,
    totalItems: payTotalItems,
    totalPages: payTotalPages,
    paginatedItems: pagedPayments,
  } = usePagination(s?.paymentHistory ?? [], 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reports &amp; Exports</h1>
          <p className="text-sm text-muted-foreground">
            Real-time analytics charts, official printable report paper, and Excel workbooks.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}>
            Print / Save PDF
          </Button>
          <a
            href={`/api/v1/reports?type=${type}&format=xlsx`}
            className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Download Excel (.xlsx)
          </a>
        </div>
      </div>

      <div className="flex gap-1 rounded-lg bg-muted p-1 w-fit print:hidden">
        {(["normal", "course", "combined"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
              type === t ? "bg-white shadow-sm" : "text-muted-foreground"
            }`}
          >
            {t} Report
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded bg-red-50 p-3 text-sm text-red-700 print:hidden">{error}</div>
      )}

      {/* Official Authentic Report Paper */}
      <div className="rounded-lg border border-border bg-white p-6 shadow-sm print:border-none print:p-0 print:shadow-none space-y-6">
        <div className="border-b-2 border-slate-800 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                Official Institution Report
              </p>
              <h2 className="text-xl font-bold text-slate-900">
                {report?.institutionName || "Nitya Sundaram ERP"}
              </h2>
              <p className="text-sm font-medium capitalize text-slate-700">
                {type} Report • FR-037–039
              </p>
            </div>
            <div className="text-right text-xs text-slate-600 space-y-0.5">
              <p>
                <span className="font-semibold">Ref ID:</span>{" "}
                <span className="font-mono">{report?.referenceId || "-"}</span>
              </p>
              <p>
                <span className="font-semibold">Generated:</span>{" "}
                {report ? new Date(report.generatedAt).toLocaleString("en-GB") : "-"}
              </p>
              <p>
                <span className="font-semibold">Prepared By:</span>{" "}
                {report?.generatedBy?.name || "-"} ({report?.generatedBy?.role?.replace("_", " ") || "-"})
              </p>
            </div>
          </div>
        </div>

        {/* Charts & Graphs */}
        {s && (
          <div className="grid gap-4 md:grid-cols-2">
            <PieChartCard
              title="Student Programme Distribution"
              description="Approved active students by programme"
              slices={[
                { label: "Normal (Activity)", value: s.normalStudents, color: "#0ea5e9" },
                { label: "Course (Academic)", value: s.courseStudents, color: "#2563eb" },
                { label: "Dual-Enrolled", value: s.dualStudents, color: "#8b5cf6" },
                { label: "Pending", value: s.pendingStudents, color: "#f59e0b" },
              ]}
            />
            <PieChartCard
              title="Attendance Breakdown"
              description={`Overall attendance rate: ${s.attendanceRate}% (${s.totalAttendance} records)`}
              slices={[
                { label: "Present", value: s.presentCount, color: "#10b981" },
                { label: "Absent", value: s.absentCount, color: "#ef4444" },
                { label: "Late", value: s.lateCount, color: "#f59e0b" },
                { label: "Excused", value: s.excusedCount, color: "#64748b" },
              ]}
            />
            <BarChartCard
              title="Institution Metrics Graph"
              description="Live counts from database"
              bars={
                type === "normal"
                  ? [
                      { label: "Normal Stu", value: s.normalStudents, color: "#0ea5e9" },
                      { label: "Activities", value: s.activities, color: "#10b981" },
                      { label: "Present", value: s.presentCount, color: "#2563eb" },
                      { label: "Absent", value: s.absentCount, color: "#ef4444" },
                    ]
                  : type === "course"
                    ? [
                        { label: "Course Stu", value: s.courseStudents, color: "#2563eb" },
                        { label: "Courses", value: s.courses, color: "#0ea5e9" },
                        { label: "Results", value: s.resultsCount, color: "#8b5cf6" },
                        { label: "Pass %", value: s.passRate, color: "#10b981" },
                      ]
                    : [
                        { label: "Students", value: s.normalStudents + s.courseStudents + s.dualStudents, color: "#2563eb" },
                        { label: "Teachers", value: s.teachers, color: "#0ea5e9" },
                        { label: "Parents", value: s.parents, color: "#8b5cf6" },
                        { label: "Courses", value: s.courses, color: "#14b8a6" },
                        { label: "Results", value: s.resultsCount, color: "#10b981" },
                      ]
              }
            />
            {type === "combined" ? (
              <PieChartCard
                title="Fee Collection Overview"
                description={`Billed: ${s.totalBilled} • Collected: ${s.totalPaid}`}
                slices={[
                  { label: "Collected", value: s.totalPaid, color: "#10b981" },
                  { label: "Pending", value: s.pendingFees, color: "#f59e0b" },
                ]}
              />
            ) : (
              <BarChartCard
                title="Grade Distribution"
                description={`Average Score: ${s.averagePercentage}% • Pass Rate: ${s.passRate}%`}
                bars={s.gradeDistribution.map((g, idx) => ({
                  label: `Grade ${g.grade}`,
                  value: g.count,
                  color: ["#10b981", "#2563eb", "#0ea5e9", "#8b5cf6", "#f59e0b", "#ef4444"][idx % 6],
                }))}
              />
            )}
          </div>
        )}

        {/* Structured Official Data Table */}
        <Card className="print:border-slate-300 print:shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Verified Summary Statement</CardTitle>
            <CardDescription>Authentic database figures as of report generation timestamp</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-slate-50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 w-16">S.No</th>
                    <th className="px-3 py-2">Category / Metric</th>
                    <th className="px-3 py-2 text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report?.rows.map((r, idx) => (
                    <tr key={r.Category}>
                      <td className="px-3 py-2 text-xs text-muted-foreground">{idx + 1}</td>
                      <td className="px-3 py-2 font-medium">{r.Category}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{r.Count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {s && s.attendanceRows.length > 0 && (
          <Card className="print:border-slate-300 print:shadow-none print:break-inside-avoid">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Attendance Breakdown by Mode</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-slate-50 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Mode</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2 text-right">Records</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {s.attendanceRows.map((ar, idx) => (
                      <tr key={`${ar.Mode}-${ar.Status}-${idx}`}>
                        <td className="px-3 py-2 capitalize">{ar.Mode}</td>
                        <td className="px-3 py-2">{ar.Status}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">{ar.Count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {s && s.paymentHistory.length > 0 && (
          <Card className="print:border-slate-300 print:shadow-none print:break-inside-avoid">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Fee Payment History</CardTitle>
              <CardDescription>Verified &amp; completed payment receipts (cannot be deleted)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-slate-50 text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Receipt No</th>
                      <th className="px-3 py-2">Student</th>
                      <th className="px-3 py-2">Fee</th>
                      <th className="px-3 py-2">Method / Ref</th>
                      <th className="px-3 py-2">Paid Date</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pagedPayments.map((p) => (
                      <tr key={p._id}>
                        <td className="px-3 py-2 font-mono text-xs">{p.receiptNumber}</td>
                        <td className="px-3 py-2">
                          <span className="font-medium">{p.studentName}</span>{" "}
                          <span className="text-xs text-muted-foreground">({p.studentIdCode})</span>
                        </td>
                        <td className="px-3 py-2">{p.feeTitle}</td>
                        <td className="px-3 py-2 text-xs">
                          <span className="capitalize">{p.method}</span>
                          {p.transactionId !== "-" ? ` • ${p.transactionId}` : ""}
                        </td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">
                          {new Date(p.paidAt).toLocaleString("en-GB")}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">₹{p.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="print:hidden">
                <PaginationControls
                  page={payPage}
                  totalPages={payTotalPages}
                  totalItems={payTotalItems}
                  pageSize={payPageSize}
                  onPageChange={setPayPage}
                  onPageSizeChange={setPayPageSize}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Official Signatory Block */}
        <div className="grid gap-8 border-t border-border pt-6 text-xs text-slate-600 sm:grid-cols-3">
          <div>
            <p className="font-semibold text-slate-800">Prepared By</p>
            <p className="mt-6 border-t border-slate-400 pt-1">
              {report?.generatedBy?.name || "Administrator"}
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Verified By</p>
            <p className="mt-6 border-t border-slate-400 pt-1">Academic / Operations Head</p>
          </div>
          <div>
            <p className="font-semibold text-slate-800">Authorised Signatory</p>
            <p className="mt-6 border-t border-slate-400 pt-1">Institution Seal &amp; Signature</p>
          </div>
        </div>
      </div>
    </div>
  );
}
