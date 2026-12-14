import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { FeeModel } from "@/db/models/system/fee.model";
import { StudentModel } from "@/db/models/people/student.model";
import { ParentModel } from "@/db/models/people/parent.model";
import { ParentStudentLinkModel } from "@/db/models/people/parent-student-link.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { notifyStudentAndParentsInApp, notifySuperAdminsInApp } from "@/lib/notifications/in-app";
import { createFee, listFees } from "@/modules/fees/fee.service";
import { recordPayment } from "@/modules/fees/payment.service";
import { ServiceError } from "@/modules/shared/student.service";

const createSchema = z.object({
  studentId: z.string().min(1),
  feeType: z.enum(["admission", "course", "activity"]),
  title: z.string().min(2),
  amount: z.number().min(1),
  dueDate: z.string().min(8),
});

const patchSchema = z.discriminatedUnion("action", [
  z.object({
    id: z.string().min(1),
    action: z.literal("submit_proof"),
    screenshotUrl: z.string().min(5),
    transactionId: z.string().optional(),
    submittedAmount: z.number().min(1).optional(),
  }),
  z.object({
    id: z.string().min(1),
    action: z.literal("verify_payment"),
    amount: z.number().min(1).optional(),
  }),
  z.object({
    id: z.string().min(1),
    action: z.literal("reject_payment"),
    reason: z.string().optional(),
  }),
]);

async function resolveStudentIdForUser(userId: string, role: string): Promise<string | undefined> {
  if (role === "normal_student" || role === "course_student") {
    const stu = await StudentModel.findOne({ userId }).select("_id").lean();
    return stu?._id?.toString();
  }
  if (role === "parent") {
    const parent = await ParentModel.findOne({ userId }).select("_id").lean();
    if (!parent) return undefined;
    const link = await ParentStudentLinkModel.findOne({
      parentId: parent._id,
      status: "verified",
    })
      .select("studentId")
      .lean();
    return link?.studentId?.toString();
  }
  return undefined;
}

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "R");
  if (!auth.ok) return auth.response;

  let studentId = new URL(req.url).searchParams.get("studentId") ?? undefined;
  if (
    auth.user.role === "normal_student" ||
    auth.user.role === "course_student" ||
    auth.user.role === "parent"
  ) {
    await connectDB();
    studentId = await resolveStudentIdForUser(auth.user.id, auth.user.role);
    if (!studentId) return ok([]);
  }
  return ok(await listFees(studentId));
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "C");
  if (!auth.ok) return auth.response;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid fee payload.", 400, parsed.error.flatten());
  const fee = await createFee(parsed.data, {
    id: auth.user.id,
    role: auth.user.role,
    ip: req.headers.get("x-forwarded-for") ?? undefined,
  });
  return ok(fee, 201);
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "R");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return fail("VALIDATION_ERROR", "Invalid fee payment update.", 400, parsed.error.flatten());
    }

    await connectDB();
    const fee = await FeeModel.findById(parsed.data.id);
    if (!fee) return fail("NOT_FOUND", "Fee record not found.", 404);

    if (parsed.data.action === "submit_proof") {
      if (
        auth.user.role === "normal_student" ||
        auth.user.role === "course_student" ||
        auth.user.role === "parent"
      ) {
        const ownStudentId = await resolveStudentIdForUser(auth.user.id, auth.user.role);
        if (!ownStudentId || fee.studentId.toString() !== ownStudentId) {
          return fail("FORBIDDEN", "You can only submit payment proof for your own fee.", 403);
        }
      }

      const dueRemaining = Math.max(1, fee.amount - fee.paidAmount);
      fee.paymentProof = {
        screenshotUrl: parsed.data.screenshotUrl.trim(),
        transactionId: parsed.data.transactionId?.trim() || undefined,
        submittedAmount: parsed.data.submittedAmount ?? dueRemaining,
        submittedAt: new Date(),
        verificationStatus: "pending_verification",
      };
      fee.markModified("paymentProof");
      await fee.save();

      await notifySuperAdminsInApp({
        type: "general",
        title: "Fee Payment Screenshot Submitted",
        message: `Payment screenshot submitted for "${fee.title}" (₹${fee.paymentProof.submittedAmount}). Please verify.`,
        meta: { feeId: fee._id.toString(), link: "/admin/fees" },
      });

      return ok(fee);
    }

    // Verify or Reject is strictly Super Admin only
    if (auth.user.role !== "super_admin") {
      return fail("FORBIDDEN", "Only Super Admin can verify or reject fee payments.", 403);
    }

    if (parsed.data.action === "verify_payment") {
      const remaining = Math.max(0, fee.amount - fee.paidAmount);
      const amountToCredit = parsed.data.amount ?? fee.paymentProof?.submittedAmount ?? remaining;

      const txId = fee.paymentProof?.transactionId;
      if (fee.paymentProof) {
        fee.paymentProof.verificationStatus = "verified";
        fee.paymentProof.verifiedBy = auth.user.id as unknown as typeof fee.createdBy;
        fee.paymentProof.verifiedAt = new Date();
        fee.markModified("paymentProof");
        await fee.save();
      }

      if (remaining <= 0) {
        return ok({ fee });
      }

      const creditAmount = Math.min(remaining, Math.max(1, amountToCredit));
      const result = await recordPayment(
        {
          feeId: fee._id.toString(),
          amount: creditAmount,
          method: "bank",
          transactionId: txId,
        },
        {
          id: auth.user.id,
          role: auth.user.role,
          ip: req.headers.get("x-forwarded-for") ?? undefined,
        }
      );

      await notifyStudentAndParentsInApp({
        studentId: fee.studentId.toString(),
        type: "general",
        title: `Fee Payment Verified: ${fee.title}`,
        message: `Your payment of ₹${creditAmount} for "${fee.title}" has been verified by Super Admin. Status: ${result.fee.status.toUpperCase()}.`,
        includeParents: true,
        meta: { feeId: fee._id.toString(), link: "/student/fees" },
      });

      return ok(result);
    }

    // reject_payment
    if (fee.paymentProof) {
      fee.paymentProof.verificationStatus = "rejected";
      fee.paymentProof.rejectionReason = parsed.data.reason?.trim() || "Payment proof rejected.";
      fee.paymentProof.verifiedBy = auth.user.id as unknown as typeof fee.createdBy;
      fee.paymentProof.verifiedAt = new Date();
      fee.markModified("paymentProof");
      await fee.save();
    }

    await notifyStudentAndParentsInApp({
      studentId: fee.studentId.toString(),
      type: "general",
      title: `Fee Payment Proof Rejected: ${fee.title}`,
      message: `Your payment proof for "${fee.title}" was rejected: ${fee.paymentProof?.rejectionReason}. Please re-upload a valid screenshot.`,
      includeParents: true,
      meta: { feeId: fee._id.toString(), link: "/student/fees" },
    });

    return ok(fee);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Failed to process fee payment update.", 500);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "U");
  if (!auth.ok) return auth.response;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail("VALIDATION_ERROR", "id is required.", 400);
  await connectDB();
  const fee = await FeeModel.findById(id).lean();
  if (!fee) return fail("NOT_FOUND", "Fee record not found.", 404);
  if (fee.status === "paid" || fee.paidAmount > 0) {
    return fail(
      "PAYMENT_COMPLETED",
      "Completed or partially paid fee records cannot be deleted.",
      409
    );
  }
  await FeeModel.findByIdAndDelete(id);
  return ok({ deleted: true });
}
