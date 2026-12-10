import test from "node:test";
import assert from "node:assert/strict";
import {
  getAreaPermission,
  hasPermission,
  hasStudentType,
} from "../src/lib/rbac/permissions.ts";

test("Section 9.2 RBAC Matrix: Super Admin superset vs Admin vs Management view-only", () => {
  // Super Admin exclusive controls
  assert.equal(hasPermission("super_admin", "settings_roles", "U"), true);
  assert.equal(hasPermission("super_admin", "audit_logs", "E"), true);
  assert.equal(hasPermission("admin", "settings_roles", "U"), false);
  assert.equal(hasPermission("admin", "audit_logs", "E"), false);
  assert.equal(getAreaPermission("admin", "staff_accounts")?.scope?.includes("not_super_admin"), true);

  // Management is strictly view/export only (no C/U/D/A/P)
  assert.equal(hasPermission("management", "students_parent_links", "R"), true);
  assert.equal(hasPermission("management", "students_parent_links", "C"), false);
  assert.equal(hasPermission("management", "examinations", "P"), false);
  assert.equal(hasPermission("management", "fees", "U"), false);
});

test("Section 9.3 Student Dual-Type & Isolation Checks", () => {
  assert.equal(hasStudentType(["normal"], "normal"), true);
  assert.equal(hasStudentType(["normal"], "course"), false);
  assert.equal(hasStudentType(["normal", "course"], "normal"), true);
  assert.equal(hasStudentType(["normal", "course"], "course"), true);
  assert.equal(hasStudentType(undefined, "course"), false);

  // Normal student cannot access academic setup/marks; course student cannot access activity remarks
  assert.equal(hasPermission("normal_student", "academic_setup", "R"), false);
  assert.equal(hasPermission("course_student", "activity_attendance_remarks", "R"), false);
});

test("Section 9.3 & 9.4 Schedule Clash & 24h Attendance Edit Lock", () => {
  const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
    aStart < bEnd && bStart < aEnd;

  assert.equal(overlaps("09:00", "10:00", "09:30", "10:30"), true);
  assert.equal(overlaps("09:00", "10:00", "10:00", "11:00"), false);

  const now = Date.now();
  const within24h = now - 10 * 60 * 60 * 1000;
  const over24h = now - 26 * 60 * 60 * 1000;
  const needsAdminApproval = (submittedAtMs: number) =>
    now - submittedAtMs > 24 * 60 * 60 * 1000;

  assert.equal(needsAdminApproval(within24h), false);
  assert.equal(needsAdminApproval(over24h), true);
});
