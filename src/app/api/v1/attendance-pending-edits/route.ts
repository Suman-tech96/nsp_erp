import { NextRequest } from "next/server";
import { connectDB } from "@/db/connection";
import { AttendanceRecordModel } from "@/db/models/daily-work/attendance-record.model";
import { StudentModel } from "@/db/models/people/student.model";
import { InstitutionSettingModel } from "@/db/models/system/institution-setting.model";
import { ok } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "academic_attendance", "A");
  if (!auth.ok) return auth.response;

  await connectDB();
  const [pendingEdits, settings, agg] = await Promise.all([
    AttendanceRecordModel.find({ "pendingEdit.requestedStatus": { $exists: true } })
      .populate("studentId", "name studentIdCode")
      .sort({ "pendingEdit.requestedAt": -1 })
      .lean(),
    InstitutionSettingModel.findOne().lean(),
    AttendanceRecordModel.aggregate([
      { $match: { status: { $ne: "Excused" } } },
      {
        $group: {
          _id: "$studentId",
          total: { $sum: 1 },
          attended: {
            $sum: {
              $cond: [{ $in: ["$status", ["Present", "Late"]] }, 1, 0],
            },
          },
        },
      },
    ]),
  ]);

  const threshold = settings?.lowAttendanceThreshold ?? 75;
  const lowIds = agg
    .filter((a: { total: number; attended: number }) => a.total > 0 && (a.attended / a.total) * 100 < threshold)
    .map((a: { _id: unknown }) => a._id);

  const lowStudents = lowIds.length
    ? await StudentModel.find({ _id: { $in: lowIds } }).select("name studentIdCode email").lean()
    : [];

  const lowAttendance = lowStudents.map((s) => {
    const stat = agg.find((a: { _id: unknown }) => String(a._id) === String(s._id)) as {
      total: number;
      attended: number;
    };
    return {
      student: s,
      total: stat.total,
      attended: stat.attended,
      percentage: Math.round((stat.attended / stat.total) * 100),
      threshold,
    };
  });

  return ok({ pendingEdits, lowAttendance, threshold });
}
