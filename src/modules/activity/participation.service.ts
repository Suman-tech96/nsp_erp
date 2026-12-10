import { connectDB } from "@/db/connection";
import { ParticipationRecordModel } from "@/db/models/daily-work/participation-record.model";
import { StudentModel } from "@/db/models/people/student.model";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

async function generateCertificateNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CERT-${year}-`;
  const count = await ParticipationRecordModel.countDocuments({
    certificateNumber: { $regex: `^${prefix}` },
  });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

export async function listParticipationRecords(params?: {
  studentId?: string;
  activityId?: string;
}) {
  await connectDB();
  const filter: Record<string, unknown> = {};
  if (params?.studentId) filter.studentId = params.studentId;
  if (params?.activityId) filter.activityId = params.activityId;

  return ParticipationRecordModel.find(filter)
    .populate("studentId", "name studentIdCode")
    .populate("activityId", "name category")
    .sort({ recordDate: -1 })
    .lean();
}

export async function createParticipationRecord(
  input: {
    studentId: string;
    activityId: string;
    remark: string;
    achievement?: string;
    certificateTitle?: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const student = await StudentModel.findById(input.studentId).lean();
  if (!student) throw new ServiceError("NOT_FOUND", "Student not found.", 404);
  if (!student.studentTypes.includes("normal")) {
    throw new ServiceError(
      "WRONG_STUDENT_TYPE",
      "Activity remarks/certificates apply only to Normal students.",
      403
    );
  }

  const certNum = input.certificateTitle?.trim()
    ? await generateCertificateNumber()
    : undefined;

  const rec = await ParticipationRecordModel.create({
    studentId: input.studentId,
    activityId: input.activityId,
    recordedBy: actor.id,
    remark: input.remark.trim(),
    achievement: input.achievement?.trim() || undefined,
    certificateTitle: input.certificateTitle?.trim() || undefined,
    certificateNumber: certNum,
    ...(certNum ? { issuedAt: new Date() } : {}),
    recordDate: new Date(),
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "participation_record_create",
    area: "activity_attendance_remarks",
    targetId: rec._id.toString(),
    ip: actor.ip,
  });

  return rec;
}
