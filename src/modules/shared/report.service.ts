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

export type ReportType = "normal" | "course" | "combined";

export async function buildReportData(type: ReportType) {
  await connectDB();

  const [
    normalStudents,
    courseStudents,
    dualStudents,
    teachers,
    parents,
    activities,
    courses,
    attendanceAgg,
    results,
    fees,
  ] = await Promise.all([
    StudentModel.countDocuments({ studentTypes: ["normal"], admissionStatus: "approved" }),
    StudentModel.countDocuments({ studentTypes: ["course"], admissionStatus: "approved" }),
    StudentModel.countDocuments({ studentTypes: { $all: ["normal", "course"] }, admissionStatus: "approved" }),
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
  ]);

  const passCount = results.filter((r) => r.passed).length;
  const passRate = results.length > 0 ? Math.round((passCount / results.length) * 100) : 0;
  const finance = fees[0] ?? { totalBilled: 0, totalPaid: 0 };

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
      { Category: "Exam Pass Rate (%)", Count: passRate }
    );
  }
  if (type === "combined") {
    rows.push(
      { Category: "Dual-Enrolled Students (Both)", Count: dualStudents },
      { Category: "Active Teachers / Instructors", Count: teachers },
      { Category: "Registered Parents", Count: parents },
      { Category: "Total Fees Billed", Count: finance.totalBilled },
      { Category: "Total Fees Collected", Count: finance.totalPaid }
    );
  }

  return {
    type,
    generatedAt: new Date().toISOString(),
    summary: {
      normalStudents,
      courseStudents,
      dualStudents,
      teachers,
      parents,
      activities,
      courses,
      resultsCount: results.length,
      passRate,
      totalBilled: finance.totalBilled,
      totalPaid: finance.totalPaid,
      attendanceBreakdown: attendanceAgg,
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
