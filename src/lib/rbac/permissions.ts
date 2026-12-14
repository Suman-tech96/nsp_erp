import type { StudentType, UserRole } from "@/types/auth";
import type {
  AreaPermission,
  PermissionAction,
  PermissionArea,
} from "@/types/permissions";

/**
 * Permission Matrix:
 * - Super Admin has FULL access to everything Admin can do PLUS exclusive
 *   Super Admin capabilities (Settings/Roles CRUD, Super Admin account management,
 *   Audit Log export, Security/Integrations/Backups).
 * - Admin has operational CRUD/Approve/Publish/Export, but CANNOT edit Settings/Roles,
 *   cannot manage Super Admin accounts, and cannot export Audit Logs.
 */
export const PERMISSION_MATRIX: Record<
  UserRole,
  Partial<Record<PermissionArea, AreaPermission>>
> = {
  super_admin: {
    settings_roles: { actions: ["C", "R", "U", "D"] },
    staff_accounts: { actions: ["C", "R", "U", "D", "E"] },
    students_parent_links: { actions: ["C", "R", "U", "D", "A", "E"] },
    activities_setup: { actions: ["C", "R", "U", "D", "E"] },
    academic_setup: { actions: ["C", "R", "U", "D", "E"] },
    activity_attendance_remarks: { actions: ["C", "R", "U", "A", "E"] },
    academic_attendance: { actions: ["C", "R", "U", "A", "E"] },
    examinations: { actions: ["C", "R", "U", "D", "P", "E"] },
    marks: { actions: ["C", "R", "U", "A", "E"] },
    results_report_cards: { actions: ["C", "R", "A", "P", "E"] },
    notices: { actions: ["C", "R", "U", "D", "A", "P", "E"] },
    documents: { actions: ["C", "R", "U", "D", "A", "P", "E"] },
    certificates: { actions: ["C", "R", "U", "D", "P", "E"] },
    fees: { actions: ["C", "R", "U", "A", "E"] },
    audit_logs: { actions: ["R", "E"] },
  },
  admin: {
    settings_roles: { actions: ["R"] },
    staff_accounts: { actions: ["C", "R", "U", "D", "E"], scope: ["not_super_admin"] },
    students_parent_links: { actions: ["C", "R", "U", "D", "A", "E"] },
    activities_setup: { actions: ["C", "R", "U", "D", "E"] },
    academic_setup: { actions: ["C", "R", "U", "D", "E"] },
    activity_attendance_remarks: { actions: ["R", "U", "A", "E"] },
    academic_attendance: { actions: ["R", "U", "A", "E"] },
    examinations: { actions: ["C", "R", "U", "D", "P", "E"] },
    marks: { actions: ["R", "U", "A", "E"] },
    results_report_cards: { actions: ["C", "R", "A", "P", "E"] },
    notices: { actions: ["C", "R", "U", "D", "A", "P", "E"] },
    documents: { actions: ["C", "R", "U", "D", "A", "P", "E"] },
    certificates: { actions: ["C", "R", "U", "D", "P", "E"] },
    fees: { actions: ["C", "R", "U", "A", "E"] },
    audit_logs: { actions: ["R"] },
  },
  teacher: {
    staff_accounts: { actions: ["R"], scope: ["own"] },
    students_parent_links: { actions: ["R"], scope: ["assigned"] },
    activities_setup: { actions: ["R"], scope: ["assigned"] },
    academic_setup: { actions: ["R"], scope: ["assigned"] },
    activity_attendance_remarks: { actions: ["C", "R", "U", "E"], scope: ["assigned"] },
    academic_attendance: { actions: ["C", "R", "U", "E"], scope: ["assigned"] },
    examinations: { actions: ["C", "R", "U"], scope: ["assigned"] },
    marks: { actions: ["C", "R", "U", "E"], scope: ["assigned", "until_submitted"] },
    results_report_cards: { actions: ["R"], scope: ["assigned"] },
    notices: { actions: ["C", "R", "U"], scope: ["draft_only"] },
    documents: { actions: ["C", "R", "U", "D"], scope: ["own"] },
    certificates: { actions: ["C", "R"], scope: ["assigned"] },
  },
  normal_student: {
    students_parent_links: { actions: ["R"], scope: ["own"] },
    activities_setup: { actions: ["R"], scope: ["own"] },
    activity_attendance_remarks: { actions: ["R"], scope: ["own"] },
    notices: { actions: ["R"] },
    documents: { actions: ["R"] },
    certificates: { actions: ["R", "E"], scope: ["own"] },
    fees: { actions: ["R"], scope: ["own"] },
  },
  course_student: {
    students_parent_links: { actions: ["R"], scope: ["own"] },
    academic_setup: { actions: ["R"], scope: ["own"] },
    academic_attendance: { actions: ["R"], scope: ["own"] },
    examinations: { actions: ["R"], scope: ["own"] },
    marks: { actions: ["R"], scope: ["own", "published_only"] },
    results_report_cards: { actions: ["R", "E"], scope: ["own", "published_only"] },
    notices: { actions: ["R"] },
    documents: { actions: ["R"] },
    certificates: { actions: ["R", "E"], scope: ["own"] },
    fees: { actions: ["R"], scope: ["own"] },
  },
  parent: {
    students_parent_links: { actions: ["R"], scope: ["verified_children"] },
    activities_setup: { actions: ["R"], scope: ["verified_children"] },
    academic_setup: { actions: ["R"], scope: ["verified_children"] },
    activity_attendance_remarks: { actions: ["R"], scope: ["verified_children"] },
    academic_attendance: { actions: ["R"], scope: ["verified_children"] },
    examinations: { actions: ["R"], scope: ["verified_children"] },
    marks: { actions: ["R"], scope: ["verified_children", "published_only"] },
    results_report_cards: { actions: ["R", "E"], scope: ["verified_children", "published_only"] },
    notices: { actions: ["R"] },
    documents: { actions: ["R"] },
    certificates: { actions: ["R", "E"], scope: ["verified_children"] },
    fees: { actions: ["R"], scope: ["verified_children"] },
  },
  management: {
    staff_accounts: { actions: ["R"] },
    students_parent_links: { actions: ["R", "E"] },
    activities_setup: { actions: ["R"] },
    academic_setup: { actions: ["R"] },
    activity_attendance_remarks: { actions: ["R", "E"] },
    academic_attendance: { actions: ["R", "E"] },
    examinations: { actions: ["R"] },
    results_report_cards: { actions: ["R", "E"] },
    notices: { actions: ["R"] },
    documents: { actions: ["R"] },
    certificates: { actions: ["R"] },
    fees: { actions: ["R", "E"] },
  },
};

export function hasPermission(
  role: UserRole,
  area: PermissionArea,
  action: PermissionAction
): boolean {
  const perm = PERMISSION_MATRIX[role]?.[area];
  return Boolean(perm?.actions.includes(action));
}

export function getAreaPermission(
  role: UserRole,
  area: PermissionArea
): AreaPermission | null {
  return PERMISSION_MATRIX[role]?.[area] ?? null;
}

export function hasStudentType(
  studentTypes: StudentType[] | undefined,
  requiredType: StudentType
): boolean {
  return Array.isArray(studentTypes) && studentTypes.includes(requiredType);
}
