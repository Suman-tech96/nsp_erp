import { connectDB } from "@/db/connection";
import { ExaminationModel, type IGradeRule } from "@/db/models/exams/examination.model";
import { AcademicSessionModel } from "@/db/models/academics/academic-session.model";
import { CourseModel } from "@/db/models/academics/course.model";
import { BatchModel } from "@/db/models/academics/batch.model";
import { SubjectModel } from "@/db/models/academics/subject.model";
import { CourseEnrollmentModel } from "@/db/models/academics/course-enrollment.model";
import { notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

const ALLOWED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"];

export async function listExaminations(params?: {
  batchId?: string;
  batchIds?: string[];
  hideUnreleasedPapers?: boolean;
}) {
  await connectDB();
  void AcademicSessionModel;
  void CourseModel;
  void BatchModel;
  void SubjectModel;
  const filter: Record<string, unknown> = {};
  if (params?.batchIds?.length) filter.batchId = { $in: params.batchIds };
  else if (params?.batchId) filter.batchId = params.batchId;

  const exams = await ExaminationModel.find(filter)
    .populate("sessionId", "name")
    .populate("courseId", "name code")
    .populate("batchId", "name")
    .populate("subjects.subjectId", "name code")
    .sort({ createdAt: -1 })
    .lean();

  if (!params?.hideUnreleasedPapers) return exams;

  const now = Date.now();
  return exams.map((exam) => ({
    ...exam,
    subjects: exam.subjects.map((sub) => {
      if (sub.questionPaper?.releaseAt && new Date(sub.questionPaper.releaseAt).getTime() > now) {
        return {
          ...sub,
          questionPaper: {
            title: sub.questionPaper.title,
            releaseAt: sub.questionPaper.releaseAt,
            hidden: true,
          },
        };
      }
      return sub;
    }),
  }));
}

export async function createExamination(
  input: {
    title: string;
    category: "Class Test" | "Mid-Term" | "Final" | "Practical" | "Other";
    sessionId: string;
    courseId: string;
    batchId: string;
    subjects: Array<{
      subjectId: string;
      examDate: string;
      maxMarks: number;
      passingMarks: number;
    }>;
    gradingScale?: IGradeRule[];
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();

  for (const s of input.subjects) {
    if (s.passingMarks > s.maxMarks) {
      throw new ServiceError(
        "INVALID_MARKS",
        "Passing marks cannot exceed maximum marks.",
        400
      );
    }
  }

  const exam = await ExaminationModel.create({
    title: input.title.trim(),
    category: input.category,
    sessionId: input.sessionId,
    courseId: input.courseId,
    batchId: input.batchId,
    subjects: input.subjects.map((s) => ({
      subjectId: s.subjectId,
      examDate: new Date(s.examDate),
      maxMarks: s.maxMarks,
      passingMarks: s.passingMarks,
    })),
    ...(input.gradingScale?.length ? { gradingScale: input.gradingScale } : {}),
    status: "scheduled",
    createdBy: actor.id,
  });

  // Notify enrolled Course students in-app
  const enrs = await CourseEnrollmentModel.find({
    batchId: input.batchId,
    status: "active",
  })
    .populate("studentId", "_id name")
    .lean();

  for (const enr of enrs) {
    const stu = enr.studentId as unknown as { _id?: { toString(): string }; name?: string };
    if (stu?._id) {
      await notifyStudentAndParentsInApp({
        studentId: stu._id.toString(),
        type: "notice",
        title: `Exam Scheduled: ${exam.title}`,
        message: `Hello ${stu.name}, ${exam.title} (${exam.category}) has been scheduled for your batch.`,
        includeParents: true,
        meta: { examId: exam._id.toString() },
      });
    }
  }

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "exam_create",
    area: "examinations",
    targetId: exam._id.toString(),
    ip: actor.ip,
  });

  return exam;
}

export async function attachQuestionPaper(
  input: {
    examId: string;
    subjectId: string;
    title: string;
    fileName: string;
    fileSizeBytes: number;
    fileUrl: string;
    releaseAt: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();

  const lower = input.fileName.toLowerCase();
  if (!ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    throw new ServiceError("INVALID_FILE_TYPE", "Only PDF, JPG, or PNG files are allowed.", 400);
  }
  if (input.fileSizeBytes > 10 * 1024 * 1024) {
    throw new ServiceError("FILE_TOO_LARGE", "Question paper must be 10 MB or smaller.", 400);
  }

  const exam = await ExaminationModel.findById(input.examId);
  if (!exam) throw new ServiceError("NOT_FOUND", "Examination not found.", 404);

  const sub = exam.subjects.find((s) => String(s.subjectId) === input.subjectId);
  if (!sub) throw new ServiceError("NOT_FOUND", "Subject not part of this exam.", 404);

  sub.questionPaper = {
    title: input.title.trim(),
    fileName: input.fileName.trim(),
    fileUrl: input.fileUrl.trim(),
    uploadedBy: actor.id as unknown as typeof sub.questionPaper extends { uploadedBy: infer U } ? U : never,
    uploadedAt: new Date(),
    releaseAt: new Date(input.releaseAt),
  };

  await exam.save();

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "question_paper_upload",
    area: "examinations",
    targetId: exam._id.toString(),
    details: { subjectId: input.subjectId, releaseAt: input.releaseAt },
    ip: actor.ip,
  });

  return exam;
}
