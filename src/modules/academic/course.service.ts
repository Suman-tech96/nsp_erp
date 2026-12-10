import { connectDB } from "@/db/connection";
import { CourseModel } from "@/db/models/academics/course.model";
import { BatchModel } from "@/db/models/academics/batch.model";
import { ClassSectionModel } from "@/db/models/academics/class.model";
import { SubjectModel } from "@/db/models/academics/subject.model";
import { ServiceError } from "@/modules/shared/student.service";

export async function listCourses() {
  await connectDB();
  return CourseModel.find().sort({ createdAt: -1 }).lean();
}

export async function createCourse(input: {
  name: string;
  code: string;
  description?: string;
  usesClassesAndSections?: boolean;
}) {
  await connectDB();
  const code = input.code.trim().toUpperCase();
  const dup = await CourseModel.findOne({ code }).lean();
  if (dup) throw new ServiceError("CONFLICT", `Course code '${code}' already exists.`, 409);

  return CourseModel.create({
    name: input.name.trim(),
    code,
    description: input.description?.trim() || undefined,
    usesClassesAndSections: Boolean(input.usesClassesAndSections),
  });
}

export async function listBatches(courseId?: string) {
  await connectDB();
  const filter = courseId ? { courseId } : {};
  return BatchModel.find(filter)
    .populate("courseId", "name code usesClassesAndSections")
    .populate("sessionId", "name status")
    .sort({ createdAt: -1 })
    .lean();
}

export async function createBatch(input: {
  name: string;
  courseId: string;
  sessionId: string;
  capacity?: number;
}) {
  await connectDB();
  return BatchModel.create({
    name: input.name.trim(),
    courseId: input.courseId,
    sessionId: input.sessionId,
    ...(input.capacity ? { capacity: input.capacity } : {}),
  });
}

export async function listClasses(batchId?: string) {
  await connectDB();
  const filter = batchId ? { batchId } : {};
  return ClassSectionModel.find(filter)
    .populate("batchId", "name")
    .sort({ name: 1, section: 1 })
    .lean();
}

export async function createClassSection(input: {
  name: string;
  section?: string;
  batchId: string;
}) {
  await connectDB();
  return ClassSectionModel.create({
    name: input.name.trim(),
    section: input.section?.trim() || undefined,
    batchId: input.batchId,
  });
}

export async function listSubjects(courseId?: string) {
  await connectDB();
  const filter = courseId ? { courseId } : {};
  return SubjectModel.find(filter)
    .populate("courseId", "name code")
    .sort({ name: 1 })
    .lean();
}

export async function createSubject(input: {
  name: string;
  code: string;
  courseId: string;
  maxMarks?: number;
  passingMarks?: number;
}) {
  await connectDB();
  const maxMarks = input.maxMarks ?? 100;
  const passingMarks = input.passingMarks ?? 35;
  if (passingMarks > maxMarks) {
    throw new ServiceError("INVALID_MARKS", "Passing marks cannot exceed maximum marks.", 400);
  }
  const code = input.code.trim().toUpperCase();
  const dup = await SubjectModel.findOne({ courseId: input.courseId, code }).lean();
  if (dup) throw new ServiceError("CONFLICT", `Subject code '${code}' already exists for this course.`, 409);

  return SubjectModel.create({
    name: input.name.trim(),
    code,
    courseId: input.courseId,
    maxMarks,
    passingMarks,
  });
}
