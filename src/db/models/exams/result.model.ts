import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IResultSubjectSnapshot {
  subjectId: mongoose.Types.ObjectId;
  subjectName: string;
  subjectCode: string;
  maxMarks: number;
  passingMarks: number;
  score: number;
  absent: boolean;
  passed: boolean;
}

export interface IResult extends Document {
  examId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  rollNumber: string;
  version: number;
  isLatest: boolean;
  subjects: IResultSubjectSnapshot[];
  totalObtained: number;
  totalMax: number;
  percentage: number;
  passed: boolean;
  grade: string;
  publishedBy: mongoose.Types.ObjectId;
  publishedAt: Date;
  reopenReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ResultSchema = new Schema<IResult>(
  {
    examId: { type: Schema.Types.ObjectId, ref: "Examination", required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    rollNumber: { type: String, required: true, trim: true },
    version: { type: Number, required: true, default: 1 },
    isLatest: { type: Boolean, default: true, index: true },
    subjects: [
      {
        subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
        subjectName: { type: String, required: true },
        subjectCode: { type: String, required: true },
        maxMarks: { type: Number, required: true },
        passingMarks: { type: Number, required: true },
        score: { type: Number, required: true },
        absent: { type: Boolean, default: false },
        passed: { type: Boolean, required: true },
      },
    ],
    totalObtained: { type: Number, required: true },
    totalMax: { type: Number, required: true },
    percentage: { type: Number, required: true },
    passed: { type: Boolean, required: true },
    grade: { type: String, required: true },
    publishedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    publishedAt: { type: Date, default: Date.now },
    reopenReason: { type: String, trim: true },
  },
  { timestamps: true }
);

ResultSchema.index({ examId: 1, studentId: 1, version: 1 }, { unique: true });

ResultSchema.plugin(auditFieldsPlugin);

export const ResultModel: Model<IResult> =
  mongoose.models.Result || mongoose.model<IResult>("Result", ResultSchema);
