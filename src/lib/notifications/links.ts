import type { UserRole } from "@/types/auth";

export interface NotificationRouteInput {
  type?: string;
  title?: string;
  message?: string;
  meta?: Record<string, unknown>;
}

export function resolveNotificationHref(
  n: NotificationRouteInput,
  role?: UserRole,
  currentPathname?: string
): string {
  const explicitLink = typeof n.meta?.link === "string" ? n.meta.link : "";
  if (explicitLink.startsWith("/")) {
    return explicitLink;
  }

  const title = (n.title || "").toLowerCase();
  const msg = (n.message || "").toLowerCase();
  const text = `${title} ${msg}`;
  const isStudentPortal =
    role === "normal_student" ||
    role === "course_student" ||
    role === "parent" ||
    (!role && currentPathname?.startsWith("/student"));

  if (isStudentPortal) {
    if (n.type === "result" || text.includes("result")) return "/student/results";
    if (n.type === "absence_alert" || text.includes("absent") || text.includes("attendance"))
      return "/student/attendance";
    if (n.type === "schedule_change" || text.includes("schedule") || text.includes("timetable"))
      return "/student/schedule";
    if (n.type === "notice" || text.includes("notice")) return "/student/notices";
    if (text.includes("certificate")) return "/student/certificates";
    if (n.meta?.documentId || text.includes("document") || text.includes("study material"))
      return "/student/study-materials";
    if (n.meta?.examId || text.includes("exam")) return "/student/exams";
    if (text.includes("leave")) return "/student/leave";
    if (text.includes("fee") || text.includes("payment")) return "/student/fees";
    if (text.includes("query")) return "/student/queries";
    return "/student";
  }

  if (role === "teacher") {
    if (n.type === "notice" || text.includes("notice")) return "/teacher/notices";
    if (n.type === "schedule_change" || text.includes("schedule")) return "/teacher/groups";
    if (text.includes("marks")) return "/teacher/marks";
    if (text.includes("exam")) return "/teacher/exams";
    if (text.includes("attendance")) return "/teacher/attendance";
    if (text.includes("query")) return "/teacher/queries";
    return "/teacher";
  }

  if (role === "management") {
    if (text.includes("attendance")) return "/management/attendance";
    if (text.includes("result") || text.includes("exam")) return "/management/performance";
    if (text.includes("fee")) return "/management/finance";
    return "/management";
  }

  // Admin / Super Admin (or default)
  if (n.type === "notice" || text.includes("notice")) return "/admin/notices";
  if (text.includes("marks") || text.includes("document") || text.includes("approval"))
    return "/admin/approvals";
  if (text.includes("parent")) return "/admin/parents";
  if (text.includes("student") || text.includes("admission")) return "/admin/students";
  if (text.includes("leave") || text.includes("attendance")) return "/admin/attendance";
  if (text.includes("query")) return "/admin/queries";
  if (text.includes("fee") || text.includes("payment")) return "/admin/fees";
  if (text.includes("exam") || text.includes("result")) return "/admin/exams";
  return "/admin";
}
