import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export type OtpPurpose = "login" | "register" | "2fa" | "reset";

export interface IOtpRequest extends Document {
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  resendCount: number;
  lastSentAt: Date;
  expiresAt: Date;
  consumedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OtpRequestSchema = new Schema<IOtpRequest>(
  {
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    purpose: {
      type: String,
      required: true,
      enum: ["login", "register", "2fa", "reset"],
    },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    resendCount: { type: Number, default: 1 },
    lastSentAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true, index: true },
    consumedAt: { type: Date },
  },
  { timestamps: true }
);

OtpRequestSchema.index({ email: 1, purpose: 1, createdAt: -1 });

OtpRequestSchema.plugin(auditFieldsPlugin);

export const OtpRequestModel: Model<IOtpRequest> =
  mongoose.models.OtpRequest ||
  mongoose.model<IOtpRequest>("OtpRequest", OtpRequestSchema);
