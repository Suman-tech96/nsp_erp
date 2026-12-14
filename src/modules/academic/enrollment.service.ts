import { connectDB } from "@/db/connection";
import { CourseEnrollmentModel } from "@/db/models/academics/course-enrollment.model";
import { AcademicSessionModel } from "@/db/models/academics/academic-session.model";
import { CourseModel } from "@/db/models/academics/course.model";
import { BatchModel } from "@/db/models/academics/batch.model";
import { ClassSectionModel } from "@/db/models/academics/class.model";
import { SubjectModel } from "@/db/models/academics/subject.model";
import { StudentModel } from "@/db/models/people/student.model";
import { notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

export async function listEnrollments(params?: { studentId?: string; batchId?: string; status?: string }) {
  await connectDB();
  void AcademicSessionModel;
  void CourseModel;
  void ClassSectionModel;
  void SubjectModel;
  const filter: Record<string, unknown> = {};
  if (params?.studentId) filter.studentId = params.studentId;
  if (params?.batchId) filter.batchId = params.batchId;
  if (params?.status) filter.status = params.status;

  return CourseEnrollmentModel.find(filter)
    .populate("studentId", "name studentIdCode email studentTypes")
    .populate("sessionId", "name")
    .populate("courseId", "name code")
    .populate("batchId", "name")
    .populate("classId", "name section")
    .populate("subjectIds", "name code")
    .sort({ createdAt: -1 })
    .lean();
}

export async function enrollStudentInCourse(
  input: {
    studentId: string;
    sessionId: string;
    courseId: string;
    batchId: string;
    classId?: string;
    rollNumber: string;
    subjectIds: string[];
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const [student, batch] = await Promise.all([
    StudentModel.findById(input.studentId),
    BatchModel.findById(input.batchId),
  ]);

  if (!student) throw new ServiceError("NOT_FOUND", "Student not found.", 404);
  if (!batch || batch.status !== "active") {
    throw new ServiceError("NOT_FOUND", "Active batch not found.", 404);
  }

  // SRS Section 2: Block wrong-type enrolment
  if (student.admissionStatus !== "approved" || student.accountStatus !== "active") {
    throw new ServiceError("STUDENT_INACTIVE", "Student must be approved and active.", 400);
  }
  if (!student.studentTypes.includes("course")) {
    throw new ServiceError(
      "WRONG_STUDENT_TYPE",
      "Only Course (or Dual-type) students can be enrolled in academic courses.",
      403
    );
  }

  // Check duplicate active enrolment in same batch
  const dupStudent = await CourseEnrollmentModel.findOne({
    studentId: student._id,
    batchId: batch._id,
    status: "active",
  }).lean();
  if (dupStudent) {
    throw new ServiceError("CONFLICT", "Student is already actively enrolled in this batch.", 409);
  }

  // Key check: Unique roll number per batch
  const roll = input.rollNumber.trim();
  const dupRoll = await CourseEnrollmentModel.findOne({
    batchId: batch._id,
    rollNumber: roll,
    status: "active",
  }).lean();
  if (dupRoll) {
    throw new ServiceError("DUPLICATE_ROLL_NUMBER", `Roll number '${roll}' is already used in this batch.`, 409);
  }

  let finalSubjectIds = input.subjectIds;
  if (!finalSubjectIds || finalSubjectIds.length === 0) {
    const courseSubjects = await SubjectModel.find({ courseId: input.courseId }).select("_id").lean();
    finalSubjectIds = courseSubjects.map((s) => s._id.toString());
  }

  const enrollment = await CourseEnrollmentModel.create({
    studentId: student._id,
    sessionId: input.sessionId,
    courseId: input.courseId,
    batchId: batch._id,
    ...(input.classId ? { classId: input.classId } : {}),
    rollNumber: roll,
    subjectIds: finalSubjectIds,
    startDate: new Date(),
    status: "active",
    enrolledBy: actor.id,
  });

  await notifyStudentAndParentsInApp({
    studentId: student._id.toString(),
    type: "general",
    title: "Course Enrolment Confirmed",
    message: `Hello ${student.name}, you have been enrolled in batch ${batch.name} with Roll Number ${roll}.`,
    includeParents: true,
    meta: { batchId: batch._id.toString(), rollNumber: roll },
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "course_enroll",
    area: "academic_setup",
    targetId: enrollment._id.toString(),
    details: { studentId: student._id.toString(), batchId: batch._id.toString(), rollNumber: roll },
    ip: actor.ip,
  });

  return enrollment;
}
