import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export type MarkStatus = "Draft" | "Submitted" | "Returned" | "Approved" | "Published";

export interface IMark extends Document {
  examId: mongoose.Types.ObjectId;
  subjectId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  rollNumber: string;
  score: number;
  absent: boolean;
  status: MarkStatus;
  locked: boolean;
  returnRemark?: string;
  revisionReason?: string;
  enteredBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const MarkSchema = new Schema<IMark>(
  {
    examId: { type: Schema.Types.ObjectId, ref: "Examination", required: true, index: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    rollNumber: { type: String, required: true, trim: true },
    score: { type: Number, required: true, min: 0 },
    absent: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["Draft", "Submitted", "Returned", "Approved", "Published"],
      default: "Draft",
      index: true,
    },
    locked: { type: Boolean, default: false },
    returnRemark: { type: String, trim: true },
    revisionReason: { type: String, trim: true },
    enteredBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: { type: Date },
  },
  { timestamps: true }
);

// Key check (Section 6): unique marks per student, exam, and subject
MarkSchema.index({ examId: 1, subjectId: 1, studentId: 1 }, { unique: true });

MarkSchema.plugin(auditFieldsPlugin);

export const MarkModel: Model<IMark> =
  mongoose.models.Mark || mongoose.model<IMark>("Mark", MarkSchema);
