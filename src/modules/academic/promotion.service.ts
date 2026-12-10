import { connectDB } from "@/db/connection";
import { CourseEnrollmentModel } from "@/db/models/academics/course-enrollment.model";
import { StudentModel } from "@/db/models/people/student.model";
import { notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

export interface PromoteItemInput {
  enrollmentId: string;
  newRollNumber: string;
}

export async function promoteOrTransferEnrollments(
  input: {
    items: PromoteItemInput[];
    mode: "promoted" | "transferred";
    targetSessionId: string;
    targetCourseId: string;
    targetBatchId: string;
    targetClassId?: string;
    targetSubjectIds: string[];
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const errors: Array<{ enrollmentId: string; message: string }> = [];
  let processed = 0;

  for (const item of input.items) {
    const oldEnr = await CourseEnrollmentModel.findById(item.enrollmentId);
    if (!oldEnr || oldEnr.status !== "active") {
      errors.push({ enrollmentId: item.enrollmentId, message: "Active enrolment not found." });
      continue;
    }

    const roll = item.newRollNumber.trim();
    const dupRoll = await CourseEnrollmentModel.findOne({
      batchId: input.targetBatchId,
      rollNumber: roll,
      status: "active",
    }).lean();
    if (dupRoll) {
      errors.push({
        enrollmentId: item.enrollmentId,
        message: `Roll number '${roll}' already exists in target batch.`,
      });
      continue;
    }

    // Close old enrolment with endDate (SRS: never overwrite old records)
    oldEnr.status = input.mode;
    oldEnr.endDate = new Date();
    await oldEnr.save();

    await CourseEnrollmentModel.create({
      studentId: oldEnr.studentId,
      sessionId: input.targetSessionId,
      courseId: input.targetCourseId,
      batchId: input.targetBatchId,
      ...(input.targetClassId ? { classId: input.targetClassId } : {}),
      rollNumber: roll,
      subjectIds: input.targetSubjectIds,
      startDate: new Date(),
      status: "active",
      enrolledBy: actor.id,
    });

    const student = await StudentModel.findById(oldEnr.studentId).select("name").lean();
    if (student) {
      await notifyStudentAndParentsInApp({
        studentId: oldEnr.studentId.toString(),
        type: "general",
        title: `Academic ${input.mode === "promoted" ? "Promotion" : "Transfer"} Notice`,
        message: `Hello ${student.name}, your enrolment has been ${input.mode}. New Roll Number: ${roll}.`,
        includeParents: true,
        meta: { rollNumber: roll },
      });
    }

    processed++;
  }

  if (processed === 0 && errors.length > 0) {
    throw new ServiceError("PROMOTION_FAILED", errors[0].message, 400);
  }

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: `course_${input.mode}`,
    area: "academic_setup",
    details: { processed, errorCount: errors.length, targetBatchId: input.targetBatchId },
    ip: actor.ip,
  });

  return { processed, errors };
}
