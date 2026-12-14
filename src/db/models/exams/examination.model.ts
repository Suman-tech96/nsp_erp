import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export interface IQuestionPaperMeta {
  title: string;
  fileName: string;
  fileUrl: string;
  uploadedBy: mongoose.Types.ObjectId;
  uploadedAt: Date;
  releaseAt: Date;
}

export interface IExamSubject {
  subjectId: mongoose.Types.ObjectId;
  examDate: Date;
  maxMarks: number;
  passingMarks: number;
  questionPaper?: IQuestionPaperMeta;
}

export interface IGradeRule {
  grade: string;
  minPercentage: number;
}

export interface IExamination extends Document {
  title: string;
  category: "Class Test" | "Mid-Term" | "Final" | "Practical" | "Other";
  sessionId: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  batchId: mongoose.Types.ObjectId;
  subjects: IExamSubject[];
  gradingScale: IGradeRule[];
  status: "scheduled" | "published" | "reopened";
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_GRADING: IGradeRule[] = [
  { grade: "A+", minPercentage: 90 },
  { grade: "A", minPercentage: 80 },
  { grade: "B", minPercentage: 70 },
  { grade: "C", minPercentage: 60 },
  { grade: "D", minPercentage: 50 },
  { grade: "F", minPercentage: 0 },
];

const ExaminationSchema = new Schema<IExamination>(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["Class Test", "Mid-Term", "Final", "Practical", "Other"],
      default: "Mid-Term",
    },
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    subjects: [
      {
        subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
        examDate: { type: Date, required: true },
        maxMarks: { type: Number, required: true, min: 1 },
        passingMarks: { type: Number, required: true, min: 0 },
        questionPaper: {
          title: { type: String, trim: true },
          fileName: { type: String, trim: true },
          fileUrl: { type: String, trim: true },
          uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
          uploadedAt: { type: Date },
          releaseAt: { type: Date },
        },
      },
    ],
    gradingScale: {
      type: [
        {
          grade: { type: String, required: true },
          minPercentage: { type: Number, required: true },
        },
      ],
      default: DEFAULT_GRADING,
    },
    status: {
      type: String,
      enum: ["scheduled", "published", "reopened"],
      default: "scheduled",
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

ExaminationSchema.plugin(auditFieldsPlugin);

export const ExaminationModel: Model<IExamination> =
  mongoose.models.Examination ||
  mongoose.model<IExamination>("Examination", ExaminationSchema);
