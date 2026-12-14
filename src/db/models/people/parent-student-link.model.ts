import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export type ParentLinkStatus = "pending" | "verified" | "rejected";

export interface IParentStudentLink extends Document {
  parentId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  relation: "father" | "mother" | "guardian";
  status: ParentLinkStatus;
  verifiedBy?: mongoose.Types.ObjectId;
  verifiedAt?: Date;
  rejectionReason?: string;
  consent?: {
    version: string;
    consentedAt: Date;
    method: "web_checkbox" | "signed_form" | "email_otp";
  };
  createdAt: Date;
  updatedAt: Date;
}

const ParentStudentLinkSchema = new Schema<IParentStudentLink>(
  {
    parentId: { type: Schema.Types.ObjectId, ref: "Parent", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    relation: {
      type: String,
      enum: ["father", "mother", "guardian"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
      index: true,
    },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    verifiedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
    consent: {
      version: { type: String },
      consentedAt: { type: Date },
      method: { type: String, enum: ["web_checkbox", "signed_form", "email_otp"] },
    },
  },
  { timestamps: true }
);

// Key check: unique parent-student link (Section 6)
ParentStudentLinkSchema.index({ parentId: 1, studentId: 1 }, { unique: true });

ParentStudentLinkSchema.plugin(auditFieldsPlugin);

export const ParentStudentLinkModel: Model<IParentStudentLink> =
  mongoose.models.ParentStudentLink ||
  mongoose.model<IParentStudentLink>("ParentStudentLink", ParentStudentLinkSchema);
