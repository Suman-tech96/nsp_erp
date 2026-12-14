import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IClassSection extends Document {
  name: string; // e.g., "Class 10"
  section?: string; // e.g., "A"
  batchId: mongoose.Types.ObjectId;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const ClassSectionSchema = new Schema<IClassSection>(
  {
    name: { type: String, required: true, trim: true },
    section: { type: String, trim: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
  },
  { timestamps: true }
);

ClassSectionSchema.plugin(auditFieldsPlugin);

export const ClassSectionModel: Model<IClassSection> =
  mongoose.models.ClassSection ||
  mongoose.model<IClassSection>("ClassSection", ClassSectionSchema);
