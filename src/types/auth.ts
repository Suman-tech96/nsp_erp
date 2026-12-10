export type StudentType = "normal" | "course";

export type UserRole =
  | "super_admin"
  | "admin"
  | "teacher"
  | "normal_student"
  | "course_student"
  | "parent"
  | "management";

export type AccountStatus = "active" | "inactive" | "deactivated";

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
  name: string;
  studentTypes?: StudentType[];
  sessionVersion: number;
  type: "access" | "refresh";
}

export interface SessionUser {
  id: string;
  role: UserRole;
  name: string;
  studentTypes: StudentType[];
  sessionVersion: number;
}
