import * as XLSX from "xlsx";
import { connectDB } from "@/db/connection";
import { StudentModel } from "@/db/models/people/student.model";
import { StaffProfileModel } from "@/db/models/people/staff-profile.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ActivityModel } from "@/db/models/activities/activity.model";
import { CourseModel } from "@/db/models/academics/course.model";
import { AttendanceRecordModel } from "@/db/models/daily-work/attendance-record.model";
import { ResultModel } from "@/db/models/exams/result.model";
import { FeeModel } from "@/db/models/system/fee.model";
import { PaymentModel } from "@/db/models/system/payment.model";
import { InstitutionSettingModel } from "@/db/models/system/institution-setting.model";

export type ReportType = "normal" | "course" | "combined";

export async function buildReportData(
  type: ReportType,
  generatedBy?: { name: string; role: string }
) {
  await connectDB();

  const [
    settings,
    normalStudents,
    courseStudents,
    dualStudents,
    pendingStudents,
    teachers,
    parents,
    activities,
    courses,
    attendanceAgg,
    results,
    fees,
    payments,
  ] = await Promise.all([
    InstitutionSettingModel.findOne().select("institutionName").lean(),
    StudentModel.countDocuments({ studentTypes: ["normal"], admissionStatus: "approved" }),
    StudentModel.countDocuments({ studentTypes: ["course"], admissionStatus: "approved" }),
    StudentModel.countDocuments({ studentTypes: { $all: ["normal", "course"] }, admissionStatus: "approved" }),
    StudentModel.countDocuments({ admissionStatus: "pending" }),
    StaffProfileModel.countDocuments({ status: "active" }),
    ParentModel.countDocuments(),
    ActivityModel.countDocuments({ status: "active" }),
    CourseModel.countDocuments({ status: "active" }),
    AttendanceRecordModel.aggregate([
      { $group: { _id: { mode: "$mode", status: "$status" }, count: { $sum: 1 } } },
    ]),
    ResultModel.find({ isLatest: true }).select("percentage passed grade").lean(),
    FeeModel.aggregate([
      { $group: { _id: null, totalBilled: { $sum: "$amount" }, totalPaid: { $sum: "$paidAmount" } } },
    ]),
    PaymentModel.find({ status: "paid" })
      .populate("studentId", "name studentIdCode")
      .populate("feeId", "title feeType")
      .sort({ paidAt: -1 })
      .limit(100)
      .lean(),
  ]);

  const passCount = results.filter((r) => r.passed).length;
  const passRate = results.length > 0 ? Math.round((passCount / results.length) * 100) : 0;
  const averagePercentage =
    results.length > 0
      ? Math.round(
          (results.reduce((sum, r) => sum + (Number(r.percentage) || 0), 0) / results.length) * 100
        ) / 100
      : 0;

  const gradeCounts = new Map<string, number>();
  for (const r of results) {
    const g = r.grade || "-";
    gradeCounts.set(g, (gradeCounts.get(g) ?? 0) + 1);
  }
  const gradeDistribution = Array.from(gradeCounts.entries()).map(([grade, count]) => ({
    grade,
    count,
  }));

  const relevantModes =
    type === "normal" ? ["activity"] : type === "course" ? ["academic"] : ["activity", "academic"];
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;

  const attendanceRows: Array<{ Mode: string; Status: string; Count: number }> = [];
  for (const item of attendanceAgg as Array<{ _id: { mode?: string; status?: string }; count: number }>) {
    const mode = item._id?.mode || "academic";
    const status = item._id?.status || "Present";
    if (!relevantModes.includes(mode)) continue;
    attendanceRows.push({ Mode: mode, Status: status, Count: item.count });
    if (status === "Present") presentCount += item.count;
    else if (status === "Absent") absentCount += item.count;
    else if (status === "Late") lateCount += item.count;
    else if (status === "Excused") excusedCount += item.count;
  }
  const totalAttendance = presentCount + absentCount + lateCount + excusedCount;
  const attendanceRate =
    totalAttendance > 0 ? Math.round(((presentCount + lateCount) / totalAttendance) * 100) : 0;

  const finance = fees[0] ?? { totalBilled: 0, totalPaid: 0 };
  const pendingFees = Math.max(0, (finance.totalBilled || 0) - (finance.totalPaid || 0));

  const paymentHistory = payments.map((p) => {
    const stu = p.studentId as unknown as { name?: string; studentIdCode?: string } | null;
    const fee = p.feeId as unknown as { title?: string; feeType?: string } | null;
    return {
      _id: String(p._id),
      receiptNumber: p.receiptNumber,
      studentName: stu?.name || "-",
      studentIdCode: stu?.studentIdCode || "-",
      feeTitle: fee?.title || "Fee Payment",
      feeType: fee?.feeType || "-",
      amount: p.amount,
      method: p.method,
      transactionId: p.transactionId || "-",
      paidAt: p.paidAt ? new Date(p.paidAt).toISOString() : new Date().toISOString(),
    };
  });

  const rows: Array<Record<string, string | number>> = [];
  if (type === "normal" || type === "combined") {
    rows.push(
      { Category: "Normal Students (Activity Only)", Count: normalStudents },
      { Category: "Active Activities", Count: activities }
    );
  }
  if (type === "course" || type === "combined") {
    rows.push(
      { Category: "Course Students (Academic Only)", Count: courseStudents },
      { Category: "Active Courses", Count: courses },
      { Category: "Published Results Count", Count: results.length },
      { Category: "Exam Pass Rate (%)", Count: passRate },
      { Category: "Average Exam Score (%)", Count: averagePercentage }
    );
  }
  if (type === "combined") {
    rows.push(
      { Category: "Dual-Enrolled Students (Both)", Count: dualStudents },
      { Category: "Pending Admissions", Count: pendingStudents },
      { Category: "Active Teachers / Instructors", Count: teachers },
      { Category: "Registered Parents", Count: parents },
      { Category: "Total Fees Billed", Count: finance.totalBilled },
      { Category: "Total Fees Collected", Count: finance.totalPaid },
      { Category: "Pending Fees", Count: pendingFees }
    );
  }
  rows.push(
    { Category: "Attendance Records Logged", Count: totalAttendance },
    { Category: "Attendance Rate (%)", Count: attendanceRate }
  );

  const now = new Date();
  const refDate = now.toISOString().slice(0, 10).replace(/-/g, "");
  const referenceId = `NS-RPT-${type.toUpperCase()}-${refDate}`;

  return {
    type,
    institutionName: settings?.institutionName || "Nitya Sundaram ERP",
    referenceId,
    generatedAt: now.toISOString(),
    generatedBy: generatedBy || { name: "System", role: "admin" },
    summary: {
      normalStudents,
      courseStudents,
      dualStudents,
      pendingStudents,
      teachers,
      parents,
      activities,
      courses,
      resultsCount: results.length,
      passRate,
      averagePercentage,
      totalBilled: finance.totalBilled,
      totalPaid: finance.totalPaid,
      pendingFees,
      totalAttendance,
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      attendanceRate,
      attendanceBreakdown: attendanceAgg,
      attendanceRows,
      gradeDistribution,
      paymentHistory,
    },
    rows,
  };
}

export function exportRowsToXlsxBuffer(rows: Array<Record<string, string | number>>): Buffer {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Report");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}

export function exportReportToXlsxBuffer(report: Awaited<ReturnType<typeof buildReportData>>): Buffer {
  const wb = XLSX.utils.book_new();

  const headerRows = [
    [report.institutionName],
    [`${report.type.toUpperCase()} INSTITUTION REPORT`],
    [`Reference ID: ${report.referenceId}`, `Generated: ${new Date(report.generatedAt).toLocaleString("en-GB")}`],
    [`Prepared By: ${report.generatedBy.name} (${report.generatedBy.role})`],
    [],
    ["S.No", "Category / Metric", "Value"],
    ...report.rows.map((r, i) => [i + 1, r.Category, r.Count]),
  ];
  const summaryWs = XLSX.utils.aoa_to_sheet(headerRows);
  XLSX.utils.book_append_sheet(wb, summaryWs, "Official Summary");

  if (report.summary.attendanceRows.length > 0) {
    const attWs = XLSX.utils.json_to_sheet(report.summary.attendanceRows);
    XLSX.utils.book_append_sheet(wb, attWs, "Attendance Breakdown");
  }

  if (report.summary.gradeDistribution.length > 0) {
    const gradeWs = XLSX.utils.json_to_sheet(
      report.summary.gradeDistribution.map((g) => ({ Grade: g.grade, Students: g.count }))
    );
    XLSX.utils.book_append_sheet(wb, gradeWs, "Grade Distribution");
  }

  if (report.summary.paymentHistory.length > 0) {
    const payWs = XLSX.utils.json_to_sheet(
      report.summary.paymentHistory.map((p) => ({
        Receipt: p.receiptNumber,
        Student: p.studentName,
        StudentID: p.studentIdCode,
        Fee: p.feeTitle,
        Type: p.feeType,
        Method: p.method,
        Reference: p.transactionId,
        Amount: p.amount,
        PaidAt: new Date(p.paidAt).toLocaleString("en-GB"),
      }))
    );
    XLSX.utils.book_append_sheet(wb, payWs, "Payment History");
  }

  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}
