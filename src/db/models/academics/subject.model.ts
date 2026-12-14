import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface ISubject extends Document {
  name: string;
  code: string;
  courseId: mongoose.Types.ObjectId;
  maxMarks: number;
  passingMarks: number;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const SubjectSchema = new Schema<ISubject>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    maxMarks: { type: Number, default: 100, min: 1 },
    passingMarks: { type: Number, default: 35, min: 0 },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
  },
  { timestamps: true }
);

SubjectSchema.index({ courseId: 1, code: 1 }, { unique: true });

SubjectSchema.plugin(auditFieldsPlugin);

export const SubjectModel: Model<ISubject> =
  mongoose.models.Subject || mongoose.model<ISubject>("Subject", SubjectSchema);
