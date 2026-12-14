import { z } from "zod";

export const registerStudentSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  mobile: z.string().min(8).max(15).optional().or(z.literal("")),
  address: z.string().min(3).max(300),
  birthDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid birth date"),
  parentName: z.string().min(2).max(120).optional().or(z.literal("")),
  parentEmail: z.string().email().optional().or(z.literal("")),
  parentMobile: z.string().min(8).max(15).optional().or(z.literal("")),
  parentAddress: z.string().max(300).optional().or(z.literal("")),
  parentRelation: z.enum(["father", "mother", "guardian"]).optional(),
  parentOccupation: z.string().max(120).optional().or(z.literal("")),
  preferredTypes: z.array(z.enum(["normal", "course"])).min(1),
  admissionDetails: z.string().max(500).optional().or(z.literal("")),
  admissionStatus: z.enum(["draft", "pending"]).default("pending"),
  otpCode: z.string().length(6).optional(),
  initialPassword: z.string().min(8).optional().or(z.literal("")),
  guardianConsent: z
    .object({
      consented: z.boolean(),
      version: z.string().default("v1.0"),
      method: z.enum(["web_checkbox", "signed_form", "email_otp"]).default("web_checkbox"),
      guardianName: z.string().optional(),
      guardianEmail: z.string().email().optional().or(z.literal("")),
    })
    .optional(),
});

export const approveStudentSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  studentTypes: z.array(z.enum(["normal", "course"])).optional(),
  rejectionReason: z.string().max(300).optional(),
  initialPassword: z.string().min(8).optional(),
});

export const deactivateStudentSchema = z.object({
  reason: z.string().min(3).max(300),
  date: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid deactivation date"),
  confirmOpenItems: z.boolean().refine((v) => v === true, "Please confirm open items check"),
});

export const updateStudentProfileSchema = z.object({
  photoUrl: z.string().url().optional().or(z.literal("")),
  emergencyContact: z
    .object({
      name: z.string().min(2),
      phone: z.string().min(8).max(15),
      relation: z.string().min(2),
    })
    .optional(),
});
