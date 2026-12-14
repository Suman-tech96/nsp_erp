import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { OtpRequestModel } from "@/db/models/access/otp-request.model";
import { StudentModel } from "@/db/models/people/student.model";
import { OTP_MAX_ATTEMPTS, verifyOtpHash } from "@/lib/auth/otp";
import { hashPassword } from "@/lib/auth/password";
import { sendEmailAsync } from "@/lib/notifications/email";
import { notifyAdminsInApp, notifyStudentAndParentsInApp } from "@/lib/notifications/in-app";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { parseSpreadsheetBuffer } from "@/lib/utils/csv-excel";
import { recordAudit } from "@/modules/shared/audit.service";
import type { StudentType } from "@/types/auth";
import type { z } from "zod";
import type {
  approveStudentSchema,
  deactivateStudentSchema,
  registerStudentSchema,
} from "@/lib/validators/student.schema";

export class ServiceError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number = 400
  ) {
    super(message);
  }
}

export function calculateIsMinor(birthDate: Date): boolean {
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age < 18;
}

async function generateNextStudentId(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `stu-${year}-`;
  const [lastStudent, lastUser] = await Promise.all([
    StudentModel.findOne({ studentIdCode: { $regex: `^${prefix}`, $options: "i" } })
      .sort({ studentIdCode: -1 })
      .select("studentIdCode")
      .lean(),
    UserModel.findOne({ studentIdCode: { $regex: `^${prefix}`, $options: "i" } })
      .sort({ studentIdCode: -1 })
      .select("studentIdCode")
      .lean(),
  ]);

  const numFromStudent = lastStudent?.studentIdCode
    ? Number(lastStudent.studentIdCode.toLowerCase().replace(prefix, "")) || 0
    : 0;
  const numFromUser = lastUser?.studentIdCode
    ? Number(lastUser.studentIdCode.toLowerCase().replace(prefix, "")) || 0
    : 0;
  const nextNum = Math.max(numFromStudent, numFromUser) + 1;
  return `${prefix}${String(nextNum).padStart(4, "0")}`;
}

export async function registerStudent(
  input: z.infer<typeof registerStudentSchema>,
  actor?: { id: string; role: string; ip?: string },
  requireOtp = false
) {
  await connectDB();
  const cleanEmail = input.email.trim().toLowerCase();

  const existing = await StudentModel.findOne({ email: cleanEmail });
  if (existing) {
    throw new ServiceError("DUPLICATE_STUDENT", "A student with this email already exists.", 409);
  }

  const birthDate = new Date(input.birthDate);
  const isMinor = calculateIsMinor(birthDate);

  if (isMinor && input.admissionStatus !== "draft" && !input.guardianConsent?.consented) {
    throw new ServiceError(
      "CONSENT_REQUIRED",
      "Guardian consent is required before registering a student under 18 (DPDP compliance).",
      400
    );
  }

  if (requireOtp) {
    if (!input.otpCode) {
      throw new ServiceError("OTP_REQUIRED", "Email verification OTP is required.", 400);
    }
    const otpDoc = await OtpRequestModel.findOne({
      email: cleanEmail,
      purpose: "register",
      consumedAt: { $exists: false },
    }).sort({ createdAt: -1 });

    if (
      !otpDoc ||
      otpDoc.expiresAt.getTime() < Date.now() ||
      otpDoc.attempts >= OTP_MAX_ATTEMPTS ||
      !verifyOtpHash(cleanEmail, input.otpCode, otpDoc.codeHash)
    ) {
      if (otpDoc) {
        otpDoc.attempts += 1;
        await otpDoc.save();
      }
      throw new ServiceError("OTP_INVALID", "Invalid or expired registration OTP.", 400);
    }
    otpDoc.consumedAt = new Date();
    await otpDoc.save();
  }

  const student = await StudentModel.create({
    name: input.name.trim(),
    email: cleanEmail,
    mobile: input.mobile?.trim() || undefined,
    address: input.address.trim(),
    birthDate,
    parentName: input.parentName?.trim() || undefined,
    parentEmail: input.parentEmail?.trim().toLowerCase() || undefined,
    parentMobile: input.parentMobile?.trim() || undefined,
    parentAddress: input.parentAddress?.trim() || undefined,
    parentRelation: input.parentRelation || "guardian",
    parentOccupation: input.parentOccupation?.trim() || undefined,
    preferredTypes: input.preferredTypes,
    studentTypes: [],
    admissionDetails: input.admissionDetails?.trim() || undefined,
    admissionStatus: input.admissionStatus,
    isMinor,
    ...(input.guardianConsent?.consented
      ? {
          guardianConsent: {
            consented: true,
            version: input.guardianConsent.version,
            consentedAt: new Date(),
            method: input.guardianConsent.method,
            guardianName: input.guardianConsent.guardianName,
            guardianEmail: input.guardianConsent.guardianEmail || undefined,
          },
        }
      : {}),
  });

  await recordAudit({
    actorId: actor?.id,
    actorRole: actor?.role ?? "applicant",
    action: "student_register",
    area: "students_parent_links",
    targetId: student._id.toString(),
    details: { email: cleanEmail, preferredTypes: input.preferredTypes, isMinor },
    ip: actor?.ip,
  });

  if (input.admissionStatus !== "draft") {
    try {
      const approved = await approveOrRejectStudent(
        student._id.toString(),
        {
          decision: "approve",
          studentTypes: input.preferredTypes,
          ...(input.initialPassword ? { initialPassword: input.initialPassword } : {}),
        },
        {
          id: actor?.id || student._id.toString(),
          role: actor?.role || "system",
          ip: actor?.ip,
        }
      );
      await notifyAdminsInApp({
        type: "general",
        title: "New Student Registered",
        message: `Student ${student.name} (${approved.studentIdCode || cleanEmail}) registered under ${input.preferredTypes.join(", ")}.`,
        meta: { studentId: student._id.toString(), link: "/admin/students" },
      });
      return approved;
    } catch (err) {
      await StudentModel.findByIdAndDelete(student._id).catch(() => {});
      throw err;
    }
  }

  await notifyAdminsInApp({
    type: "general",
    title: "Student Admission Pending",
    message: `New student registration (${student.name}) is saved as draft and awaits Admin review.`,
    meta: { studentId: student._id.toString(), link: "/admin/students" },
  });

  return student;
}

export async function listStudents(params: {
  search?: string;
  type?: StudentType;
  status?: string;
  page?: number;
  limit?: number;
}) {
  await connectDB();
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 20));

  const filter: Record<string, unknown> = {};
  if (params.type) {
    filter.studentTypes = params.type;
  }
  if (params.status) {
    filter.admissionStatus = params.status;
  }
  if (params.search?.trim()) {
    const regex = new RegExp(params.search.trim(), "i");
    filter.$or = [{ name: regex }, { email: regex }, { studentIdCode: regex }];
  }

  const [items, total] = await Promise.all([
    StudentModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    StudentModel.countDocuments(filter),
  ]);

  return { items, page, limit, total };
}

export async function approveOrRejectStudent(
  studentId: string,
  input: z.infer<typeof approveStudentSchema>,
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const student = await StudentModel.findById(studentId);
  if (!student) {
    throw new ServiceError("NOT_FOUND", "Student record not found.", 404);
  }
  if (student.admissionStatus === "approved") {
    throw new ServiceError("ALREADY_APPROVED", "Student is already approved.", 409);
  }

  if (input.decision === "reject") {
    student.admissionStatus = "rejected";
    student.rejectionReason = input.rejectionReason || "Application rejected by Admin.";
    await student.save();

    sendEmailAsync({
      to: student.email,
      subject: "Nitya Sundaram ERP - Admission Status Update",
      text: `Hello ${student.name}, your admission application was not approved. Reason: ${student.rejectionReason}`,
    });

    await recordAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: "student_reject",
      area: "students_parent_links",
      targetId: student._id.toString(),
      ip: actor.ip,
    });
    return student;
  }

  const finalTypes = input.studentTypes?.length ? input.studentTypes : student.preferredTypes;
  if (!finalTypes.length) {
    throw new ServiceError("TYPE_REQUIRED", "At least one student type must be assigned.", 400);
  }

  // Workflow 3 & FR-010: Block minor approval if guardian consent is missing
  if (student.isMinor && !student.guardianConsent?.consented) {
    throw new ServiceError(
      "CONSENT_REQUIRED",
      "Guardian consent is required before approving a student under 18 (DPDP compliance).",
      400
    );
  }

  const studentIdCode = await generateNextStudentId();
  const rawPassword = input.initialPassword || process.env.SEED_DEFAULT_PASSWORD || "Password@123";
  const userRole = finalTypes.includes("course") ? "course_student" : "normal_student";

  let passwordHash = await hashPassword(rawPassword);
  if (!input.initialPassword && student.parentEmail && student.parentEmail === student.email) {
    const existingParentUser = await UserModel.findOne({
      email: student.parentEmail,
      role: "parent",
    })
      .select("+passwordHash")
      .lean();
    if (existingParentUser?.passwordHash) {
      passwordHash = existingParentUser.passwordHash;
    }
  }

  const user = await UserModel.findOneAndUpdate(
    { email: student.email, role: userRole },
    {
      $set: {
        studentIdCode,
        studentTypes: finalTypes,
        ...(input.initialPassword ? { passwordHash } : {}),
      },
      $setOnInsert: {
        name: student.name,
        role: userRole,
        email: student.email,
        ...(student.mobile ? { mobile: student.mobile } : {}),
        passwordHash,
        status: "active",
        sessionVersion: 1,
      },
    },
    { upsert: true, new: true }
  );

  student.userId = user._id;
  student.studentIdCode = studentIdCode;
  student.studentTypes = finalTypes;
  student.admissionStatus = "approved";
  student.approvedBy = actor.id as unknown as typeof student.approvedBy;
  student.approvedAt = new Date();
  await student.save();

  // Auto-link Parent if parentEmail is provided (supports shared email between parent & student)
  if (student.parentEmail) {
    const parentUser = await UserModel.findOneAndUpdate(
      { email: student.parentEmail, role: "parent" },
      {
        ...(input.initialPassword && student.parentEmail === student.email
          ? { $set: { passwordHash } }
          : {}),
        $setOnInsert: {
          name: student.parentName || `Parent of ${student.name}`,
          role: "parent",
          email: student.parentEmail,
          ...(student.parentMobile ? { mobile: student.parentMobile } : {}),
          passwordHash,
          studentTypes: [],
          status: "active",
          sessionVersion: 1,
        },
      },
      { upsert: true, new: true }
    );

    const parentDoc = await ParentModel.findOneAndUpdate(
      { userId: parentUser._id },
      {
        $setOnInsert: {
          userId: parentUser._id,
          name: student.parentName || `Parent of ${student.name}`,
          email: student.parentEmail,
          mobile: student.parentMobile,
          address: student.parentAddress || student.address,
          occupation: student.parentOccupation,
        },
      },
      { upsert: true, new: true }
    );

    await ParentStudentLinkModel.findOneAndUpdate(
      { parentId: parentDoc._id, studentId: student._id },
      {
        $setOnInsert: {
          parentId: parentDoc._id,
          studentId: student._id,
          relation: student.parentRelation || "guardian",
          status: "verified",
          verifiedBy: actor.id,
          verifiedAt: new Date(),
          ...(student.guardianConsent?.consented
            ? {
                consent: {
                  version: student.guardianConsent.version || "v1.0",
                  consentedAt: student.guardianConsent.consentedAt || new Date(),
                  method: student.guardianConsent.method || "web_checkbox",
                },
              }
            : {}),
        },
      },
      { upsert: true }
    );
  }

  sendEmailAsync({
    to: student.email,
    subject: "Welcome to Nitya Sundaram ERP - Admission Approved",
    text: `Hello ${student.name}, your admission is approved! Student ID: ${studentIdCode}. Types: ${finalTypes.join(", ")}. Sign in with Student ID (${studentIdCode}) or email.`,
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "student_approve",
    area: "students_parent_links",
    targetId: student._id.toString(),
    details: { studentIdCode, studentTypes: finalTypes },
    ip: actor.ip,
  });

  return student;
}

export async function deactivateStudent(
  studentId: string,
  input: z.infer<typeof deactivateStudentSchema>,
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const student = await StudentModel.findById(studentId);
  if (!student) {
    throw new ServiceError("NOT_FOUND", "Student not found.", 404);
  }

  student.accountStatus = "deactivated";
  student.deactivationReason = input.reason;
  student.deactivatedAt = new Date(input.date);
  await student.save();

  if (student.userId) {
    await UserModel.findByIdAndUpdate(student.userId, {
      $set: { status: "deactivated" },
      $inc: { sessionVersion: 1 },
    });
  }

  await notifyStudentAndParentsInApp({
    studentId: student._id.toString(),
    type: "general",
    title: `Account Deactivated - ${student.name}`,
    message: `The student account for ${student.name} (${student.studentIdCode || "Pending"}) has been deactivated. Reason: ${input.reason}. Historical records remain preserved.`,
    includeParents: true,
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "student_deactivate",
    area: "students_parent_links",
    targetId: student._id.toString(),
    details: { reason: input.reason, date: input.date },
    ip: actor.ip,
  });

  return student;
}

export async function bulkImportStudents(
  buffer: Buffer,
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const rows = parseSpreadsheetBuffer(buffer);
  const errors: Array<{ row: number; field: string; message: string }> = [];
  let imported = 0;

  for (let i = 0; i < rows.length; i++) {
    const rowNum = i + 2; // 1-based + header row
    const r = rows[i];

    const name = r.name || r["full name"] || "";
    const email = (r.email || "").toLowerCase();
    const address = r.address || "";
    const birthDateStr = r.birthdate || r["birth date"] || r.dob || "";
    const typeRaw = (r.type || r.preferredtypes || "normal").toLowerCase();

    if (!name || name.length < 2) {
      errors.push({ row: rowNum, field: "name", message: "Name is required (min 2 chars)." });
      continue;
    }
    if (!email || !email.includes("@")) {
      errors.push({ row: rowNum, field: "email", message: "Valid email is required." });
      continue;
    }
    if (!address) {
      errors.push({ row: rowNum, field: "address", message: "Address is required." });
      continue;
    }
    const birthDate = new Date(birthDateStr);
    if (!birthDateStr || Number.isNaN(birthDate.getTime())) {
      errors.push({ row: rowNum, field: "birthDate", message: "Valid birthDate (YYYY-MM-DD) is required." });
      continue;
    }

    const exists = await StudentModel.findOne({ email }).lean();
    if (exists) {
      errors.push({ row: rowNum, field: "email", message: `Duplicate email: ${email}` });
      continue;
    }

    const preferredTypes: StudentType[] = [];
    if (typeRaw.includes("normal")) preferredTypes.push("normal");
    if (typeRaw.includes("course")) preferredTypes.push("course");
    if (preferredTypes.length === 0) preferredTypes.push("normal");

    await StudentModel.create({
      name,
      email,
      mobile: r.mobile || undefined,
      address,
      birthDate,
      parentName: r.parentname || r["parent name"] || undefined,
      parentEmail: r.parentemail || r["parent email"] || undefined,
      parentMobile: r.parentmobile || r["parent mobile"] || undefined,
      preferredTypes,
      studentTypes: [],
      admissionStatus: "pending",
      isMinor: calculateIsMinor(birthDate),
    });
    imported++;
  }

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "student_bulk_import",
    area: "students_parent_links",
    details: { total: rows.length, imported, errorCount: errors.length },
    ip: actor.ip,
  });

  return { total: rows.length, imported, skipped: errors.length, errors };
}
