import { connectDB } from "@/db/connection";
import { ExaminationModel } from "@/db/models/exams/examination.model";
import { MarkModel } from "@/db/models/exams/mark.model";
import { CourseEnrollmentModel } from "@/db/models/academics/course-enrollment.model";
import { StudentModel } from "@/db/models/people/student.model";
import { parseSpreadsheetBuffer } from "@/lib/utils/csv-excel";
import { notifyAdminsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

export async function listMarksForExam(examId: string, subjectId?: string) {
  await connectDB();
  const filter: Record<string, unknown> = { examId };
  if (subjectId) filter.subjectId = subjectId;

  return MarkModel.find(filter)
    .populate("studentId", "name studentIdCode")
    .populate("subjectId", "name code")
    .sort({ rollNumber: 1 })
    .lean();
}

export async function saveExamMarks(
  input: {
    examId: string;
    subjectId: string;
    entries: Array<{ studentId: string; rollNumber: string; score: number; absent?: boolean }>;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const exam = await ExaminationModel.findById(input.examId).lean();
  if (!exam) throw new ServiceError("NOT_FOUND", "Examination not found.", 404);

  const examSub = exam.subjects.find((s) => String(s.subjectId) === input.subjectId);
  if (!examSub) throw new ServiceError("NOT_FOUND", "Subject not part of this exam.", 404);

  const studentDocs = await StudentModel.find({
    _id: { $in: input.entries.map((e) => e.studentId) },
  })
    .select("studentTypes")
    .lean();
  const typeMap = new Map(studentDocs.map((s) => [String(s._id), s.studentTypes]));

  for (const entry of input.entries) {
    const types = typeMap.get(entry.studentId) || [];
    if (!types.includes("course")) {
      throw new ServiceError(
        "WRONG_STUDENT_TYPE",
        "Marks cannot be entered for an activity-only student.",
        403
      );
    }

    const score = entry.absent ? 0 : entry.score;
    if (score < 0 || score > examSub.maxMarks) {
      throw new ServiceError(
        "MARKS_OUT_OF_RANGE",
        `Marks for Roll ${entry.rollNumber} must be between 0 and ${examSub.maxMarks}.`,
        400
      );
    }

    const existing = await MarkModel.findOne({
      examId: input.examId,
      subjectId: input.subjectId,
      studentId: entry.studentId,
    }).lean();

    if (existing?.locked) {
      throw new ServiceError(
        "MARKS_LOCKED",
        `Marks for Roll ${entry.rollNumber} are locked (${existing.status}).`,
        409
      );
    }
  }

  let saved = 0;
  for (const entry of input.entries) {
    const score = entry.absent ? 0 : entry.score;
    await MarkModel.findOneAndUpdate(
      { examId: input.examId, subjectId: input.subjectId, studentId: entry.studentId },
      {
        $set: {
          rollNumber: entry.rollNumber.trim(),
          score,
          absent: Boolean(entry.absent),
          status: "Draft",
          locked: false,
          enteredBy: actor.id,
        },
      },
      { upsert: true, new: true }
    );
    saved++;
  }

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "marks_save_draft",
    area: "marks",
    targetId: input.examId,
    details: { subjectId: input.subjectId, count: saved },
    ip: actor.ip,
  });

  return { saved };
}

export async function importMarksCsv(
  examId: string,
  subjectId: string,
  buffer: Buffer,
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const exam = await ExaminationModel.findById(examId).lean();
  if (!exam) throw new ServiceError("NOT_FOUND", "Examination not found.", 404);
  const examSub = exam.subjects.find((s) => String(s.subjectId) === subjectId);
  if (!examSub) throw new ServiceError("NOT_FOUND", "Subject not found in exam.", 404);

  const enrollments = await CourseEnrollmentModel.find({
    batchId: exam.batchId,
    status: "active",
  })
    .select("studentId rollNumber")
    .lean();
  const rollMap = new Map(enrollments.map((e) => [e.rollNumber.trim(), String(e.studentId)]));

  const rows = parseSpreadsheetBuffer(buffer);
  const errors: Array<{ row: number; message: string }> = [];
  const validEntries: Array<{ studentId: string; rollNumber: string; score: number; absent: boolean }> = [];
  const seenRolls = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const rowNum = i + 2;
    const r = rows[i];
    const roll = (r.rollnumber || r["roll number"] || r.roll || "").trim();
    const absent = ["true", "yes", "1", "ab", "absent"].includes((r.absent || "").toLowerCase());
    const score = absent ? 0 : Number(r.score ?? r.marks);

    if (!roll || !rollMap.has(roll)) {
      errors.push({ row: rowNum, message: `Unknown roll number: '${roll}'` });
      continue;
    }
    if (seenRolls.has(roll)) {
      errors.push({ row: rowNum, message: `Duplicate roll number in file: '${roll}'` });
      continue;
    }
    if (!absent && (Number.isNaN(score) || score < 0 || score > examSub.maxMarks)) {
      errors.push({ row: rowNum, message: `Invalid score '${r.score}' (0..${examSub.maxMarks})` });
      continue;
    }
    seenRolls.add(roll);
    validEntries.push({
      studentId: rollMap.get(roll)!,
      rollNumber: roll,
      score,
      absent,
    });
  }

  if (validEntries.length > 0) {
    await saveExamMarks({ examId, subjectId, entries: validEntries }, actor);
  }

  return { total: rows.length, imported: validEntries.length, errors };
}

export async function submitOrReviewMarks(
  input: {
    examId: string;
    subjectId: string;
    action: "submit" | "approve" | "return";
    returnRemark?: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();

  if (input.action === "submit") {
    const res = await MarkModel.updateMany(
      { examId: input.examId, subjectId: input.subjectId, status: { $in: ["Draft", "Returned"] } },
      { $set: { status: "Submitted", locked: true } }
    );
    if (res.modifiedCount === 0) {
      const existingCount = await MarkModel.countDocuments({
        examId: input.examId,
        subjectId: input.subjectId,
      });
      if (existingCount === 0) {
        throw new ServiceError(
          "NO_MARKS_SAVED",
          "No marks found to submit. Please enter marks first.",
          400
        );
      }
    }
    await recordAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: "marks_submit",
      area: "marks",
      targetId: input.examId,
      details: { subjectId: input.subjectId, modified: res.modifiedCount },
      ip: actor.ip,
    });
    if (res.modifiedCount > 0) {
      await notifyAdminsInApp({
        type: "general",
        title: "Marks Pending Approval",
        message: `${res.modifiedCount} mark record(s) submitted and awaiting Admin approval.`,
        meta: { examId: input.examId, subjectId: input.subjectId, link: "/admin/approvals" },
      });
    }
    return { status: "Submitted", count: res.modifiedCount };
  }

  if (actor.role !== "admin" && actor.role !== "super_admin") {
    throw new ServiceError("FORBIDDEN", "Only Admin can approve or return marks.", 403);
  }

  if (input.action === "approve") {
    const res = await MarkModel.updateMany(
      { examId: input.examId, subjectId: input.subjectId, status: "Submitted" },
      { $set: { status: "Approved", locked: true, approvedBy: actor.id, approvedAt: new Date() } }
    );
    if (res.modifiedCount === 0) {
      throw new ServiceError("NO_SUBMITTED_MARKS", "No submitted marks available to approve.", 400);
    }
    await recordAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: "marks_approve",
      area: "marks",
      targetId: input.examId,
      details: { subjectId: input.subjectId, modified: res.modifiedCount },
      ip: actor.ip,
    });
    return { status: "Approved", count: res.modifiedCount };
  }

  // Return to teacher (unlocks Submitted or Approved marks, never Published)
  const res = await MarkModel.updateMany(
    { examId: input.examId, subjectId: input.subjectId, status: { $in: ["Submitted", "Approved"] } },
    {
      $set: {
        status: "Returned",
        locked: false,
        returnRemark: input.returnRemark || "Returned for correction.",
      },
    }
  );
  if (res.modifiedCount === 0) {
    const publishedCount = await MarkModel.countDocuments({
      examId: input.examId,
      subjectId: input.subjectId,
      status: "Published",
    });
    if (publishedCount > 0) {
      throw new ServiceError(
        "MARKS_PUBLISHED",
        "Published marks cannot be returned. Reopen the exam from Exams page first.",
        409
      );
    }
    throw new ServiceError("NO_MARKS_TO_RETURN", "No submitted or approved marks available to return.", 400);
  }
  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "marks_return",
    area: "marks",
    targetId: input.examId,
    details: { subjectId: input.subjectId, modified: res.modifiedCount },
    ip: actor.ip,
  });
  return { status: "Returned", count: res.modifiedCount };
}
