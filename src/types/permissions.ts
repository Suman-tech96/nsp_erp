export type PermissionAction = "C" | "R" | "U" | "D" | "A" | "P" | "E";

export type PermissionArea =
  | "settings_roles"
  | "staff_accounts"
  | "students_parent_links"
  | "activities_setup"
  | "academic_setup"
  | "activity_attendance_remarks"
  | "academic_attendance"
  | "examinations"
  | "marks"
  | "results_report_cards"
  | "notices"
  | "documents"
  | "certificates"
  | "fees"
  | "audit_logs";

export type ScopeRule = "all" | "own" | "assigned" | "verified_children" | "draft_only" | "published_only" | "until_submitted" | "not_super_admin";

export interface AreaPermission {
  actions: PermissionAction[];
  scope?: ScopeRule[];
}
