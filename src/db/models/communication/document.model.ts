import mongoose, { Schema, type Document, type Model } from "mongoose";

export type DocumentCategory =
  | "study_material"
  | "question_bank"
  | "past_paper"
  | "activity_file"
  | "certificate"
  | "institution_file";

export interface IDocumentRecord extends Document {
  title: string;
  category: DocumentCategory;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  storageKey: string;
  externalUrl?: string;
  audience: "everyone" | "normal_students" | "course_students" | "parents" | "teachers";
  status: "Draft" | "Pending approval" | "Published" | "Archived";
  uploadedBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DocumentSchema = new Schema<IDocumentRecord>(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["study_material", "question_bank", "past_paper", "activity_file", "certificate", "institution_file"],
      required: true,
      index: true,
    },
    fileName: { type: String, required: true, trim: true },
    fileSizeBytes: { type: Number, required: true, max: 10 * 1024 * 1024 },
    mimeType: { type: String, required: true },
    storageKey: { type: String, required: true },
    externalUrl: { type: String, trim: true },
    audience: {
      type: String,
      enum: ["everyone", "normal_students", "course_students", "parents", "teachers"],
      default: "everyone",
      index: true,
    },
    status: {
      type: String,
      enum: ["Draft", "Pending approval", "Published", "Archived"],
      default: "Pending approval",
      index: true,
    },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

DocumentSchema.index({ status: 1, audience: 1, createdAt: -1 });

export const DocumentModel: Model<IDocumentRecord> =
  mongoose.models.DocumentRecord ||
  mongoose.model<IDocumentRecord>("DocumentRecord", DocumentSchema);
