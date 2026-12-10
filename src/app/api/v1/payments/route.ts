import { NextRequest } from "next/server";
import { z } from "zod";
import { connectDB } from "@/db/connection";
import { PaymentModel } from "@/db/models/system/payment.model";
import { ok, fail } from "@/lib/api/response";
import { requirePermission } from "@/lib/rbac/guard";
import { recordPayment } from "@/modules/fees/payment.service";
import { ServiceError } from "@/modules/shared/student.service";

const postSchema = z.object({
  feeId: z.string().min(1),
  amount: z.number().min(1),
  method: z.enum(["razorpay", "cash", "bank"]).default("cash"),
  transactionId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "R");
  if (!auth.ok) return auth.response;

  await connectDB();
  const payments = await PaymentModel.find()
    .populate("studentId", "name studentIdCode")
    .populate("feeId", "title feeType")
    .sort({ paidAt: -1 })
    .limit(50)
    .lean();
  return ok(payments);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission(req, "fees", "C");
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) return fail("VALIDATION_ERROR", "Invalid payment payload.", 400, parsed.error.flatten());
    const result = await recordPayment(parsed.data, {
      id: auth.user.id,
      role: auth.user.role,
      ip: req.headers.get("x-forwarded-for") ?? undefined,
    });
    return ok(result, 201);
  } catch (err) {
    if (err instanceof ServiceError) return fail(err.code, err.message, err.status);
    return fail("INTERNAL_ERROR", "Payment failed.", 500);
  }
}
