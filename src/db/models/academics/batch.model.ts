import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IBatch extends Document {
  name: string;
  courseId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  capacity?: number;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const BatchSchema = new Schema<IBatch>(
  {
    name: { type: String, required: true, trim: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true, index: true },
    capacity: { type: Number, min: 1 },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
  },
  { timestamps: true }
);

BatchSchema.plugin(auditFieldsPlugin);

export const BatchModel: Model<IBatch> =
  mongoose.models.Batch || mongoose.model<IBatch>("Batch", BatchSchema);
