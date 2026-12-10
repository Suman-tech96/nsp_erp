import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IInstitutionSetting extends Document {
  institutionName: string;
  lowAttendanceThreshold: number; // default 75% (Q4)
  attendanceEditLockHours: number; // default 24h (Q4)
  enableFeesModule: boolean;
  enableManagementDashboard: boolean;
  enableSuperAdminDashboard: boolean;
  smsSenderId?: string;
  dltEntityId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const InstitutionSettingSchema = new Schema<IInstitutionSetting>(
  {
    institutionName: { type: String, default: "Nitya Sundaram Institution" },
    lowAttendanceThreshold: { type: Number, default: 75 },
    attendanceEditLockHours: { type: Number, default: 24 },
    enableFeesModule: { type: Boolean, default: true },
    enableManagementDashboard: { type: Boolean, default: true },
    enableSuperAdminDashboard: { type: Boolean, default: true },
    smsSenderId: { type: String },
    dltEntityId: { type: String },
  },
  { timestamps: true }
);

export const InstitutionSettingModel: Model<IInstitutionSetting> =
  mongoose.models.InstitutionSetting ||
  mongoose.model<IInstitutionSetting>("InstitutionSetting", InstitutionSettingSchema);
