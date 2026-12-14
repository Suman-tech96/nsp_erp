import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IFeePaymentProof {
  screenshotUrl: string;
  transactionId?: string;
  submittedAmount?: number;
  submittedAt: Date;
  verificationStatus: "pending_verification" | "verified" | "rejected";
  rejectionReason?: string;
  verifiedBy?: mongoose.Types.ObjectId;
  verifiedAt?: Date;
}

export interface IFee extends Document {
  studentId: mongoose.Types.ObjectId;
  feeType: "admission" | "course" | "activity";
  title: string;
  amount: number;
  paidAmount: number;
  dueDate: Date;
  status: "due" | "partial" | "paid" | "refunded";
  instalments: Array<{
    label: string;
    amount: number;
    dueDate: Date;
    paid: boolean;
  }>;
  paymentProof?: IFeePaymentProof;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FeeSchema = new Schema<IFee>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    feeType: { type: String, enum: ["admission", "course", "activity"], required: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["due", "partial", "paid", "refunded"],
      default: "due",
      index: true,
    },
    instalments: [
      {
        label: { type: String, required: true },
        amount: { type: Number, required: true },
        dueDate: { type: Date, required: true },
        paid: { type: Boolean, default: false },
      },
    ],
    paymentProof: {
      screenshotUrl: { type: String, trim: true },
      transactionId: { type: String, trim: true },
      submittedAmount: { type: Number },
      submittedAt: { type: Date },
      verificationStatus: {
        type: String,
        enum: ["pending_verification", "verified", "rejected"],
      },
      rejectionReason: { type: String, trim: true },
      verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
      verifiedAt: { type: Date },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

FeeSchema.plugin(auditFieldsPlugin);

if (mongoose.models.Fee && !mongoose.models.Fee.schema.path("paymentProof")) {
  mongoose.deleteModel("Fee");
}

export const FeeModel: Model<IFee> =
  mongoose.models.Fee || mongoose.model<IFee>("Fee", FeeSchema);
