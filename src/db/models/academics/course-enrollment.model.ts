import mongoose, { Schema, type Document, type Model } from "mongoose";
import { auditFieldsPlugin } from "@/db/plugins/audit-fields.plugin";

export type EnrollmentStatus = "active" | "promoted" | "transferred" | "ended";

export interface ICourseEnrollment extends Document {
  studentId: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  courseId: mongoose.Types.ObjectId;
  batchId: mongoose.Types.ObjectId;
  classId?: mongoose.Types.ObjectId;
  rollNumber: string;
  subjectIds: mongoose.Types.ObjectId[];
  startDate: Date;
  endDate?: Date;
  status: EnrollmentStatus;
  enrolledBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CourseEnrollmentSchema = new Schema<ICourseEnrollment>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    sessionId: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true, index: true },
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    batchId: { type: Schema.Types.ObjectId, ref: "Batch", required: true, index: true },
    classId: { type: Schema.Types.ObjectId, ref: "ClassSection" },
    rollNumber: { type: String, required: true, trim: true },
    subjectIds: [{ type: Schema.Types.ObjectId, ref: "Subject" }],
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date },
    status: {
      type: String,
      enum: ["active", "promoted", "transferred", "ended"],
      default: "active",
      index: true,
    },
    enrolledBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// Key check (Section 6): unique roll number per batch for active enrolments
CourseEnrollmentSchema.index(
  { batchId: 1, rollNumber: 1 },
  { unique: true, partialFilterExpression: { status: "active" } }
);

CourseEnrollmentSchema.plugin(auditFieldsPlugin);

export const CourseEnrollmentModel: Model<ICourseEnrollment> =
  mongoose.models.CourseEnrollment ||
  mongoose.model<ICourseEnrollment>("CourseEnrollment", CourseEnrollmentSchema);
