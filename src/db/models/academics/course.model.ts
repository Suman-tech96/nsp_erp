import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface ICourse extends Document {
  name: string;
  code: string;
  description?: string;
  usesClassesAndSections: boolean; // Q2: Optional
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const CourseSchema = new Schema<ICourse>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true, unique: true },
    description: { type: String, trim: true },
    usesClassesAndSections: { type: Boolean, default: false },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
  },
  { timestamps: true }
);

CourseSchema.plugin(auditFieldsPlugin);

export const CourseModel: Model<ICourse> =
  mongoose.models.Course || mongoose.model<ICourse>("Course", CourseSchema);
