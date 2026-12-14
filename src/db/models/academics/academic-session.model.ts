import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IAcademicSession extends Document {
  name: string; // e.g., "2026-27"
  startDate: Date;
  endDate: Date;
  status: "active" | "closed";
  createdAt: Date;
  updatedAt: Date;
}

const AcademicSessionSchema = new Schema<IAcademicSession>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ["active", "closed"], default: "active", index: true },
  },
  { timestamps: true }
);

AcademicSessionSchema.plugin(auditFieldsPlugin);

export const AcademicSessionModel: Model<IAcademicSession> =
  mongoose.models.AcademicSession ||
  mongoose.model<IAcademicSession>("AcademicSession", AcademicSessionSchema);
