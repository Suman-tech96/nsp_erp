import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";
import type { StudentType } from "@/types/auth";

export type AdmissionStatus = "draft" | "pending" | "approved" | "rejected";
export type StudentAccountStatus = "active" | "deactivated";

export interface IGuardianConsent {
  consented: boolean;
  version: string;
  consentedAt?: Date;
  method?: "web_checkbox" | "signed_form" | "email_otp";
  guardianName?: string;
  guardianEmail?: string;
}

export interface IStudent extends Document {
  userId?: mongoose.Types.ObjectId;
  studentIdCode?: string; // Generated on Admin approval (FR-006)
  name: string;
  email: string;
  mobile?: string;
  address: string;
  birthDate: Date;
  photoUrl?: string;
  emergencyContact?: {
    name: string;
    phone: string;
    relation: string;
  };
  parentName?: string;
  parentEmail?: string;
  parentMobile?: string;
  parentAddress?: string;
  parentRelation?: "father" | "mother" | "guardian";
  parentOccupation?: string;
  preferredTypes: StudentType[];
  studentTypes: StudentType[]; // Final types decided by Admin (Section 2)
  admissionDetails?: string;
  admissionStatus: AdmissionStatus;
  rejectionReason?: string;
  isMinor: boolean;
  guardianConsent?: IGuardianConsent; // FR-010 (DPDP Rules 2025)
  accountStatus: StudentAccountStatus;
  deactivationReason?: string;
  deactivatedAt?: Date;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const StudentSchema = new Schema<IStudent>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", sparse: true, index: true },
    studentIdCode: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    name: { type: String, required: true, trim: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    mobile: { type: String, trim: true },
    address: { type: String, required: true, trim: true },
    birthDate: { type: Date, required: true },
    photoUrl: { type: String, trim: true },
    emergencyContact: {
      name: { type: String, trim: true },
      phone: { type: String, trim: true },
      relation: { type: String, trim: true },
    },
    parentName: { type: String, trim: true },
    parentEmail: { type: String, trim: true, lowercase: true },
    parentMobile: { type: String, trim: true },
    parentAddress: { type: String, trim: true },
    parentRelation: { type: String, enum: ["father", "mother", "guardian"] },
    parentOccupation: { type: String, trim: true },
    preferredTypes: {
      type: [String],
      enum: ["normal", "course"],
      default: ["normal"],
    },
    studentTypes: {
      type: [String],
      enum: ["normal", "course"],
      default: [],
      index: true,
    },
    admissionDetails: { type: String, trim: true },
    admissionStatus: {
      type: String,
      enum: ["draft", "pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    rejectionReason: { type: String, trim: true },
    isMinor: { type: Boolean, default: false },
    guardianConsent: {
      consented: { type: Boolean, default: false },
      version: { type: String },
      consentedAt: { type: Date },
      method: { type: String, enum: ["web_checkbox", "signed_form", "email_otp"] },
      guardianName: { type: String, trim: true },
      guardianEmail: { type: String, trim: true, lowercase: true },
    },
    accountStatus: {
      type: String,
      enum: ["active", "deactivated"],
      default: "active",
      index: true,
    },
    deactivationReason: { type: String, trim: true },
    deactivatedAt: { type: Date },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

StudentSchema.index({ admissionStatus: 1, accountStatus: 1, createdAt: -1 });
StudentSchema.index({ studentTypes: 1, admissionStatus: 1 });

StudentSchema.plugin(auditFieldsPlugin);

export const StudentModel: Model<IStudent> =
  mongoose.models.Student || mongoose.model<IStudent>("Student", StudentSchema);
