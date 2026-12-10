import { connectDB } from "@/db/connection";
import { ExaminationModel, type IGradeRule } from "@/db/models/exams/examination.model";
import { MarkModel } from "@/db/models/exams/mark.model";
import { ResultModel } from "@/db/models/exams/result.model";
import { CourseEnrollmentModel } from "@/db/models/academics/course-enrollment.model";
import { SubjectModel } from "@/db/models/academics/subject.model";
import { notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

export function computeGrade(percentage: number, gradingScale: IGradeRule[]): string {
  const sorted = [...gradingScale].sort((a, b) => b.minPercentage - a.minPercentage);
  for (const rule of sorted) {
    if (percentage >= rule.minPercentage) return rule.grade;
  }
  return "F";
}

export async function publishExamResults(
  examId: string,
  actor: { id: string; role: string; ip?: string },
  reopenReason?: string
) {
  await connectDB();
  const exam = await ExaminationModel.findById(examId);
  if (!exam) throw new ServiceError("NOT_FOUND", "Examination not found.", 404);

  const enrollments = await CourseEnrollmentModel.find({
    batchId: exam.batchId,
    status: "active",
  })
    .populate("studentId", "name email parentEmail")
    .lean();

  if (enrollments.length === 0) {
    throw new ServiceError("NO_STUDENTS", "No enrolled students in this batch.", 400);
  }

  const allMarks = await MarkModel.find({ examId }).lean();
  const subjectIds = exam.subjects.map((s) => s.subjectId);
  const subjectDocs = await SubjectModel.find({ _id: { $in: subjectIds } }).lean();
  const subjectMap = new Map(subjectDocs.map((s) => [String(s._id), s]));

  // Workflow 16: Fails if any subject is unapproved or student marks missing
  for (const sub of exam.subjects) {
    for (const enr of enrollments) {
      const m = allMarks.find(
        (x) =>
          String(x.subjectId) === String(sub.subjectId) &&
          String(x.studentId) === String(enr.studentId._id)
      );
      if (!m || (m.status !== "Approved" && m.status !== "Published")) {
        const subName = subjectMap.get(String(sub.subjectId))?.name || String(sub.subjectId);
        throw new ServiceError(
          "UNAPPROVED_MARKS",
          `Cannot publish: marks for '${subName}' (Roll ${enr.rollNumber}) are ${m?.status || "missing"}.`,
          400
        );
      }
    }
  }

  const latestExisting = await ResultModel.findOne({ examId, isLatest: true })
    .select("version")
    .lean();
  const nextVersion = (latestExisting?.version ?? 0) + 1;

  if (latestExisting) {
    await ResultModel.updateMany({ examId, isLatest: true }, { $set: { isLatest: false } });
  }

  const snapshots = [];
  for (const enr of enrollments) {
    const stu = enr.studentId as unknown as { _id: string; name: string; email: string; parentEmail?: string };
    let totalObtained = 0;
    let totalMax = 0;
    let allPassed = true;

    const subjectSnapshots = exam.subjects.map((sub) => {
      const m = allMarks.find(
        (x) =>
          String(x.subjectId) === String(sub.subjectId) &&
          String(x.studentId) === String(stu._id)
      )!;
      const subDoc = subjectMap.get(String(sub.subjectId));
      const passed = !m.absent && m.score >= sub.passingMarks;
      if (!passed) allPassed = false;
      totalObtained += m.score;
      totalMax += sub.maxMarks;

      return {
        subjectId: sub.subjectId,
        subjectName: subDoc?.name || "Subject",
        subjectCode: subDoc?.code || "-",
        maxMarks: sub.maxMarks,
        passingMarks: sub.passingMarks,
        score: m.score,
        absent: m.absent,
        passed,
      };
    });

    const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 10000) / 100 : 0;
    const grade = computeGrade(percentage, exam.gradingScale);

    const doc = await ResultModel.create({
      examId: exam._id,
      studentId: stu._id,
      rollNumber: enr.rollNumber,
      version: nextVersion,
      isLatest: true,
      subjects: subjectSnapshots,
      totalObtained,
      totalMax,
      percentage,
      passed: allPassed,
      grade,
      publishedBy: actor.id,
      publishedAt: new Date(),
      ...(reopenReason ? { reopenReason } : {}),
    });
    snapshots.push(doc);

    await notifyStudentAndParentsInApp({
      studentId: stu._id.toString(),
      type: "result",
      title: `Exam Results Published: ${exam.title} (v${nextVersion})`,
      message: `Results for ${stu.name} (${exam.title}) are published: ${totalObtained}/${totalMax} (${percentage}%), Grade: ${grade}.`,
      includeParents: true,
      meta: { examId, version: nextVersion },
    });
  }

  await MarkModel.updateMany({ examId }, { $set: { status: "Published", locked: true } });
  exam.status = "published";
  await exam.save();

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "results_publish",
    area: "results_report_cards",
    targetId: examId,
    details: { version: nextVersion, studentCount: snapshots.length },
    ip: actor.ip,
  });

  return { version: nextVersion, publishedCount: snapshots.length };
}

export async function reopenExamForCorrection(
  examId: string,
  reason: string,
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const exam = await ExaminationModel.findById(examId);
  if (!exam) throw new ServiceError("NOT_FOUND", "Examination not found.", 404);

  exam.status = "reopened";
  await exam.save();

  await MarkModel.updateMany(
    { examId },
    { $set: { status: "Draft", locked: false, revisionReason: reason } }
  );

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "results_reopen",
    area: "results_report_cards",
    targetId: examId,
    details: { reason },
    ip: actor.ip,
  });

  return { reopened: true };
}

export async function listPublishedResults(params: { examId?: string; studentId?: string }) {
  await connectDB();
  const filter: Record<string, unknown> = { isLatest: true };
  if (params.examId) filter.examId = params.examId;
  if (params.studentId) filter.studentId = params.studentId;

  return ResultModel.find(filter)
    .populate("examId", "title category")
    .populate("studentId", "name studentIdCode")
    .sort({ publishedAt: -1 })
    .lean();
}
