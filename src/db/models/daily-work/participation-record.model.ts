import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IParticipationRecord extends Document {
  studentId: mongoose.Types.ObjectId;
  activityId: mongoose.Types.ObjectId;
  recordedBy: mongoose.Types.ObjectId; // Ref User
  remark: string;
  achievement?: string;
  certificateTitle?: string;
  certificateNumber?: string;
  issuedAt?: Date;
  recordDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ParticipationRecordSchema = new Schema<IParticipationRecord>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    activityId: { type: Schema.Types.ObjectId, ref: "Activity", required: true, index: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    remark: { type: String, required: true, trim: true },
    achievement: { type: String, trim: true },
    certificateTitle: { type: String, trim: true },
    certificateNumber: { type: String, trim: true, unique: true, sparse: true },
    issuedAt: { type: Date },
    recordDate: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

ParticipationRecordSchema.plugin(auditFieldsPlugin);

export const ParticipationRecordModel: Model<IParticipationRecord> =
  mongoose.models.ParticipationRecord ||
  mongoose.model<IParticipationRecord>("ParticipationRecord", ParticipationRecordSchema);
