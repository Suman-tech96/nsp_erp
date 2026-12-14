import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IPayment extends Document {
  feeId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  amount: number;
  method: "razorpay" | "cash" | "bank";
  receiptNumber: string;
  transactionId?: string;
  status: "paid" | "refunded";
  paidAt: Date;
  recordedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    feeId: { type: Schema.Types.ObjectId, ref: "Fee", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ["razorpay", "cash", "bank"], default: "cash" },
    receiptNumber: { type: String, required: true, unique: true },
    transactionId: { type: String, trim: true },
    status: { type: String, enum: ["paid", "refunded"], default: "paid" },
    paidAt: { type: Date, default: Date.now },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

PaymentSchema.plugin(auditFieldsPlugin);

export const PaymentModel: Model<IPayment> =
  mongoose.models.Payment || mongoose.model<IPayment>("Payment", PaymentSchema);
