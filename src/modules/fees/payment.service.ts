import { connectDB } from "@/db/connection";
import { FeeModel } from "@/db/models/system/fee.model";
import { PaymentModel } from "@/db/models/system/payment.model";
import { recordAudit } from "@/modules/shared/audit.service";
import { ServiceError } from "@/modules/shared/student.service";

async function generateReceiptNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `RCPT-${year}-`;
  const count = await PaymentModel.countDocuments({
    receiptNumber: { $regex: `^${prefix}` },
  });
  return `${prefix}${String(count + 1).padStart(4, "0")}`;
}

export async function recordPayment(
  input: {
    feeId: string;
    amount: number;
    method: "razorpay" | "cash" | "bank";
    transactionId?: string;
  },
  actor: { id: string; role: string; ip?: string }
) {
  await connectDB();
  const fee = await FeeModel.findById(input.feeId);
  if (!fee) throw new ServiceError("NOT_FOUND", "Fee record not found.", 404);
  if (input.amount <= 0) throw new ServiceError("INVALID_AMOUNT", "Amount must be positive.", 400);

  const receiptNumber = await generateReceiptNumber();
  const payment = await PaymentModel.create({
    feeId: fee._id,
    studentId: fee.studentId,
    amount: input.amount,
    method: input.method,
    receiptNumber,
    transactionId: input.transactionId?.trim() || undefined,
    status: "paid",
    paidAt: new Date(),
    recordedBy: actor.id,
  });

  fee.paidAmount += input.amount;
  fee.status = fee.paidAmount >= fee.amount ? "paid" : "partial";
  if (fee.status === "paid" && fee.paymentProof?.verificationStatus === "pending_verification") {
    fee.paymentProof.verificationStatus = "verified";
    fee.paymentProof.verifiedBy = actor.id as unknown as typeof fee.createdBy;
    fee.paymentProof.verifiedAt = new Date();
    fee.markModified("paymentProof");
  }
  await fee.save();

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.role,
    action: "fee_payment",
    area: "fees",
    targetId: payment._id.toString(),
    details: { receiptNumber, amount: input.amount, method: input.method },
    ip: actor.ip,
  });

  return { payment, fee };
}
