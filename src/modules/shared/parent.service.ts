import { connectDB } from "@/db/connection";
import { UserModel } from "@/db/models/access/user.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { StudentModel } from "@/db/models/people/student.model";
import { hashPassword } from "@/lib/auth/password";
import { sendEmailAsync } from "@/lib/notifications/email";
import { notifyAdminsInApp } from "@/lib/notifications/in-app";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

export async function createParentAccount(
  input: {
    name: string;
    email: string;
    mobile?: string;
    address?: string;
    occupation?: string;
    password?: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const cleanEmail = input.email.trim().toLowerCase();

  const existing = await UserModel.findOne({ email: cleanEmail, role: "parent" });
  if (existing) {
    throw new ServiceError("CONFLICT", "A parent account with this email already exists.", 409);
  }

  const rawPassword = input.password || process.env.SEED_DEFAULT_PASSWORD || "Password@123";
  const user = await UserModel.create({
    name: input.name.trim(),
    role: "parent",
    email: cleanEmail,
    ...(input.mobile ? { mobile: input.mobile.trim() } : {}),
    passwordHash: await hashPassword(rawPassword),
    studentTypes: [],
    status: "active",
  });

  const parent = await ParentModel.create({
    userId: user._id,
    name: input.name.trim(),
    email: cleanEmail,
    mobile: input.mobile?.trim() || undefined,
    address: input.address?.trim() || undefined,
    occupation: input.occupation?.trim() || undefined,
  });

  sendEmailAsync({
    to: cleanEmail,
    subject: "Nitya Sundaram ERP - Parent Account Created",
    text: `Hello ${parent.name}, your parent portal account is ready. Sign in using your email: ${cleanEmail}.`,
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "parent_create",
    area: "students_parent_links",
    targetId: parent._id.toString(),
    ip: actor.ip,
  });

  return parent;
}

export async function requestParentLink(
  input: {
    parentEmail?: string;
    parentId?: string;
    studentIdCode: string;
    relation: "father" | "mother" | "guardian";
    consent?: {
      version: string;
      method: "web_checkbox" | "signed_form" | "email_otp";
    };
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();

  let parent = input.parentId
    ? await ParentModel.findById(input.parentId)
    : await ParentModel.findOne({
        ...(input.parentEmail
          ? { email: input.parentEmail.trim().toLowerCase() }
          : { userId: actor.id }),
      });

  if (!parent && actor.role === "parent") {
    const user = await UserModel.findById(actor.id).lean();
    if (user?.email) {
      parent = await ParentModel.create({
        userId: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
      });
    }
  }

  if (!parent) {
    throw new ServiceError("PARENT_NOT_FOUND", "Parent profile not found.", 404);
  }

  const student = await StudentModel.findOne({
    studentIdCode: input.studentIdCode.trim(),
  });
  if (!student) {
    throw new ServiceError("STUDENT_NOT_FOUND", "No approved student found with that Student ID.", 404);
  }

  const existing = await ParentStudentLinkModel.findOne({
    parentId: parent._id,
    studentId: student._id,
  });
  if (existing) {
    throw new ServiceError("LINK_EXISTS", "A link request already exists for this child.", 409);
  }

  const link = await ParentStudentLinkModel.create({
    parentId: parent._id,
    studentId: student._id,
    relation: input.relation,
    status: "pending",
    ...(input.consent
      ? {
          consent: {
            version: input.consent.version,
            consentedAt: new Date(),
            method: input.consent.method,
          },
        }
      : {}),
  });

  await notifyAdminsInApp({
    type: "general",
    title: "Parent-Child Link Request",
    message: `Parent ${parent.name} requested linking to student ${student.name} (${student.studentIdCode}).`,
    meta: { linkId: link._id.toString(), link: "/admin/parents" },
  });

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "parent_link_request",
    area: "students_parent_links",
    targetId: link._id.toString(),
    details: { studentIdCode: student.studentIdCode, relation: input.relation },
    ip: actor.ip,
  });

  return link;
}

export async function verifyParentLink(
  linkId: string,
  decision: "verified" | "rejected",
  rejectionReason: string | undefined,
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const link = await ParentStudentLinkModel.findById(linkId);
  if (!link) {
    throw new ServiceError("NOT_FOUND", "Parent link request not found.", 404);
  }

  link.status = decision;
  link.verifiedBy = actor.id as unknown as typeof link.verifiedBy;
  link.verifiedAt = new Date();
  if (decision === "rejected") {
    link.rejectionReason = rejectionReason || "Relationship could not be verified.";
  }
  await link.save();

  if (decision === "verified" && link.consent) {
    const parent = await ParentModel.findById(link.parentId).lean();
    await StudentModel.findByIdAndUpdate(link.studentId, {
      $set: {
        guardianConsent: {
          consented: true,
          version: link.consent.version,
          consentedAt: link.consent.consentedAt,
          method: link.consent.method,
          guardianName: parent?.name,
          guardianEmail: parent?.email,
        },
      },
    });
  }

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: `parent_link_${decision}`,
    area: "students_parent_links",
    targetId: link._id.toString(),
    ip: actor.ip,
  });

  return link;
}

export async function getChildrenForParent(userId: string) {
  await connectDB();
  const parent = await ParentModel.findOne({ userId }).lean();
  if (!parent) return { verified: [], pendingCount: 0 };

  const links = await ParentStudentLinkModel.find({ parentId: parent._id })
    .populate(
      "studentId",
      "name studentIdCode email mobile address birthDate studentTypes admissionStatus accountStatus isMinor guardianConsent createdAt"
    )
    .lean();

  // Section 9 Test Matrix: pending link shows nothing; only verified children returned
  const verified = links
    .filter((l) => l.status === "verified" && l.studentId)
    .map((l) => ({
      linkId: l._id.toString(),
      relation: l.relation,
      consent: l.consent,
      student: l.studentId,
    }));

  const pendingCount = links.filter((l) => l.status === "pending").length;
  return { verified, pendingCount };
}
