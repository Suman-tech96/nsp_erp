import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IAuditLog extends Document {
  actorId?: string;
  actorName?: string;
  actorRole?: string;
  action: string;
  area: string;
  targetId?: string;
  status: "success" | "failure";
  details?: Record<string, unknown>;
  ip?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Unchangeable log of admin, marks, attendance, publishing, upload,
 * permission, account and security actions (FR-040, NFR-010: kept >= 1 year).
 */
const AuditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: String, index: true },
    actorName: { type: String, trim: true },
    actorRole: { type: String, index: true },
    action: { type: String, required: true, index: true },
    area: { type: String, required: true, index: true },
    targetId: { type: String, index: true },
    status: { type: String, enum: ["success", "failure"], default: "success" },
    details: { type: Schema.Types.Mixed },
    ip: { type: String },
  },
  { timestamps: true }
);

// Prevent accidental mutation of audit logs
AuditLogSchema.pre(["updateOne", "findOneAndUpdate", "deleteOne", "deleteMany"], function () {
  throw new Error("Audit logs are immutable and cannot be modified or deleted.");
});

export const AuditLogModel: Model<IAuditLog> =
  mongoose.models.AuditLog ||
  mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
