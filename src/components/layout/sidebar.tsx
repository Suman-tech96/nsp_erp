"use client";

import { memo, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  CreditCard,
  DatabaseBackup,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  Home,
  Layers,
  Lock,
  Megaphone,
  MessageSquare,
  Plug,
  Settings,
  ShieldAlert,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { prefetchApi } from "@/hooks/use-cached-fetch";
import type { StudentType, UserRole } from "@/types/auth";

const ROUTE_PREFETCH_API: Record<string, string[]> = {
  "/admin/students": ["/api/v1/students"],
  "/admin/parents": ["/api/v1/parents", "/api/v1/parent-links"],
  "/admin/teachers": ["/api/v1/staff"],
  "/admin/activities": ["/api/v1/activities"],
  "/admin/academics": ["/api/v1/academic-sessions", "/api/v1/courses", "/api/v1/batches"],
  "/admin/exams": ["/api/v1/examinations"],
  "/admin/notices": ["/api/v1/notices"],
  "/admin/documents": ["/api/v1/documents"],
  "/admin/fees": ["/api/v1/fees"],
  "/admin/reports": ["/api/v1/reports?type=combined&format=json"],
  "/teacher/attendance": ["/api/v1/activities", "/api/v1/batches"],
  "/teacher/exams": ["/api/v1/examinations"],
  "/teacher/marks": ["/api/v1/examinations"],
  "/teacher/uploads": ["/api/v1/documents"],
  "/teacher/notices": ["/api/v1/notices"],
  "/teacher/queries": ["/api/v1/queries"],
  "/student/notices": ["/api/v1/notices"],
  "/student/notifications": ["/api/v1/notifications"],
  "/student/leave": ["/api/v1/leave-requests"],
  "/student/queries": ["/api/v1/queries"],
  "/notifications": ["/api/v1/notifications"],
  "/student/study-materials": ["/api/v1/documents"],
  "/student/exams": ["/api/v1/examinations"],
  "/student/fees": ["/api/v1/fees"],
  "/parent/queries": ["/api/v1/queries"],
  "/parent/leave": ["/api/v1/leave-requests"],
  "/super-admin/admins": ["/api/v1/admins"],
  "/super-admin/audit": ["/api/v1/audit-logs?page=1&limit=20"],
};

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function getMenuForRole(
  role: UserRole,
  studentMode: StudentType = "normal"
): NavItem[] {
  if (role === "normal_student" || (role === "course_student" && studentMode === "normal")) {
    return [
      { label: "Home", href: "/student", icon: Home },
      { label: "My Activities", href: "/student/activities", icon: Activity },
      { label: "Attendance", href: "/student/attendance", icon: ClipboardCheck },
      { label: "Schedule", href: "/student/schedule", icon: Calendar },
      { label: "Participation History", href: "/student/remarks", icon: Award },
      { label: "Notices", href: "/student/notices", icon: Megaphone },
      { label: "Leave Requests", href: "/student/leave", icon: Calendar },
      { label: "Queries", href: "/student/queries", icon: MessageSquare },
      { label: "Guardian & Consent", href: "/student/consent", icon: UserCheck },
      { label: "Certificates", href: "/student/certificates", icon: FileText },
      { label: "Profile", href: "/student/profile", icon: User },
      { label: "Notifications", href: "/student/notifications", icon: Bell },
      { label: "Support", href: "/student/support", icon: HelpCircle },
    ];
  }

  if (role === "course_student" || role === "parent") {
    return [
      { label: "Home", href: "/student", icon: Home },
      { label: "My Course & Batch", href: "/student/course", icon: GraduationCap },
      { label: "Attendance", href: "/student/attendance", icon: ClipboardCheck },
      { label: "Timetable", href: "/student/schedule", icon: Calendar },
      { label: "Exams", href: "/student/exams", icon: CheckSquare },
      { label: "Question Bank", href: "/student/question-bank", icon: FolderOpen },
      { label: "Study Materials", href: "/student/study-materials", icon: BookOpen },
      { label: "Results", href: "/student/results", icon: FileSpreadsheet },
      { label: "Notices", href: "/student/notices", icon: Megaphone },
      { label: "Leave Requests", href: "/student/leave", icon: Calendar },
      { label: "Queries", href: "/student/queries", icon: MessageSquare },
      { label: "Guardian & Consent", href: "/student/consent", icon: UserCheck },
      { label: "Certificates", href: "/student/certificates", icon: FileText },
      { label: "Fees", href: "/student/fees", icon: CreditCard },
      { label: "Profile", href: "/student/profile", icon: User },
      { label: "Notifications", href: "/student/notifications", icon: Bell },
      { label: "Support", href: "/student/support", icon: HelpCircle },
    ];
  }

  if (role === "teacher") {
    return [
      { label: "Today", href: "/teacher", icon: Home },
      { label: "My Groups", href: "/teacher/groups", icon: Layers },
      { label: "Attendance", href: "/teacher/attendance", icon: ClipboardCheck },
      { label: "Remarks", href: "/teacher/remarks", icon: Award },
      { label: "Exams", href: "/teacher/exams", icon: CheckSquare },
      { label: "Marks", href: "/teacher/marks", icon: FileSpreadsheet },
      { label: "Uploads", href: "/teacher/uploads", icon: FolderOpen },
      { label: "Notices", href: "/teacher/notices", icon: Megaphone },
      { label: "Queries", href: "/teacher/queries", icon: MessageSquare },
      { label: "Notifications", href: "/notifications", icon: Bell },
    ];
  }

  if (role === "admin") {
    return [
      { label: "Overview", href: "/admin", icon: Home },
      { label: "Students", href: "/admin/students", icon: Users },
      { label: "Parents", href: "/admin/parents", icon: UserCheck },
      { label: "Teachers", href: "/admin/teachers", icon: GraduationCap },
      { label: "Activities", href: "/admin/activities", icon: Activity },
      { label: "Academics", href: "/admin/academics", icon: BookOpen },
      { label: "Attendance", href: "/admin/attendance", icon: ClipboardCheck },
      { label: "Exams", href: "/admin/exams", icon: CheckSquare },
      { label: "Approvals", href: "/admin/approvals", icon: ShieldAlert },
      { label: "Notices", href: "/admin/notices", icon: Megaphone },
      { label: "Documents", href: "/admin/documents", icon: FolderOpen },
      { label: "Reports", href: "/admin/reports", icon: BarChart3 },
      { label: "Fees", href: "/admin/fees", icon: CreditCard },
      { label: "Notifications", href: "/notifications", icon: Bell },
      { label: "Settings", href: "/admin/settings", icon: Settings },
    ];
  }

  if (role === "management") {
    return [
      { label: "Overview", href: "/management", icon: Home },
      { label: "Attendance", href: "/management/attendance", icon: ClipboardCheck },
      { label: "Performance", href: "/management/performance", icon: BarChart3 },
      { label: "Reports", href: "/management/reports", icon: FileSpreadsheet },
      { label: "Finance", href: "/management/finance", icon: CreditCard },
      { label: "Notifications", href: "/notifications", icon: Bell },
    ];
  }

  return [
    { label: "Institution", href: "/super-admin", icon: Home },
    { label: "Admins", href: "/super-admin/admins", icon: Users },
    { label: "Roles & Matrix", href: "/super-admin/roles", icon: Lock },
    { label: "Security", href: "/super-admin/security", icon: ShieldAlert },
    { label: "Integrations", href: "/super-admin/integrations", icon: Plug },
    { label: "Backups", href: "/super-admin/backups", icon: DatabaseBackup },
    { label: "Audit Logs", href: "/super-admin/audit", icon: FileText },
    { label: "Notifications", href: "/notifications", icon: Bell },
    { label: "Students", href: "/admin/students", icon: Users },
    { label: "Parents", href: "/admin/parents", icon: UserCheck },
    { label: "Teachers", href: "/admin/teachers", icon: GraduationCap },
    { label: "Activities", href: "/admin/activities", icon: Activity },
    { label: "Academics", href: "/admin/academics", icon: BookOpen },
    { label: "Attendance", href: "/admin/attendance", icon: ClipboardCheck },
    { label: "Exams", href: "/admin/exams", icon: CheckSquare },
    { label: "Approvals", href: "/admin/approvals", icon: ShieldAlert },
    { label: "Notices", href: "/admin/notices", icon: Megaphone },
    { label: "Documents", href: "/admin/documents", icon: FolderOpen },
    { label: "Reports", href: "/admin/reports", icon: BarChart3 },
    { label: "Fees", href: "/admin/fees", icon: CreditCard },
    { label: "Settings", href: "/admin/settings", icon: Settings },
  ];
}

export const Sidebar = memo(function Sidebar({
  role,
  studentMode,
  onNavigate,
}: {
  role: UserRole;
  studentMode?: StudentType;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const items = useMemo(() => getMenuForRole(role, studentMode), [role, studentMode]);

  function handlePrefetch(href: string) {
    const apis = ROUTE_PREFETCH_API[href];
    if (apis) {
      for (const api of apis) prefetchApi(api);
    }
  }

  return (
    <aside className="flex h-full w-64 flex-col border-r border-border bg-white">
      <div className="flex h-14 items-center border-b border-border px-5">
        <span className="text-base font-bold tracking-tight text-primary">
          Nitya Sundaram ERP
        </span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Sidebar">
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              onMouseEnter={() => handlePrefetch(item.href)}
              onFocus={() => handlePrefetch(item.href)}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
});
