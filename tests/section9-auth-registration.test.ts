import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../src/lib/auth/password.ts";
import {
  checkRateLimit,
  isAllowedOrigin,
  resetRateLimitStore,
  sanitizeText,
  stripNoSqlOperators,
} from "../src/lib/security/hardening.ts";
import {
  approveStudentSchema,
  deactivateStudentSchema,
  registerStudentSchema,
} from "../src/lib/validators/student.schema.ts";

test("Section 9.1 Registration Schema: normal, course, dual-type & minor validation", () => {
  const valid = registerStudentSchema.safeParse({
    name: "Aarav Sharma",
    email: "aarav@erp.local",
    address: "12 MG Road, Bhubaneswar",
    birthDate: "2014-05-10",
    preferredTypes: ["normal", "course"],
    admissionStatus: "pending",
    guardianConsent: {
      consented: true,
      version: "v1.0",
      method: "web_checkbox",
    },
  });
  assert.equal(valid.success, true);

  const invalidNoType = registerStudentSchema.safeParse({
    name: "A",
    email: "not-an-email",
    address: "1",
    birthDate: "invalid-date",
    preferredTypes: [],
  });
  assert.equal(invalidNoType.success, false);
});

test("Section 9.1 Approve & Deactivate Schemas (Workflow 20)", () => {
  assert.equal(
    approveStudentSchema.safeParse({
      decision: "approve",
      studentTypes: ["normal", "course"],
    }).success,
    true
  );

  assert.equal(
    deactivateStudentSchema.safeParse({
      reason: "Graduated",
      date: "2026-12-10",
      confirmOpenItems: false,
    }).success,
    false
  );
});

test("Section 9 Security: Password hashing & verification", async () => {
  const hash = await hashPassword("Password@123");
  assert.notEqual(hash, "Password@123");
  assert.equal(await verifyPassword("Password@123", hash), true);
  assert.equal(await verifyPassword("WrongPassword", hash), false);
});

test("Section 9 Security: Rate limiter 429, XSS sanitization, NoSQL guard & CORS", () => {
  resetRateLimitStore();
  for (let i = 0; i < 3; i++) {
    assert.equal(checkRateLimit("127.0.0.1:auth", 3, 60_000).allowed, true);
  }
  const blocked = checkRateLimit("127.0.0.1:auth", 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);

  const cleaned = sanitizeText("Hello <script>alert(1)</script><b>World</b>\u0000");
  assert.equal(cleaned.includes("<script>"), false);
  assert.equal(cleaned, "Hello &lt;b&gt;World&lt;/b&gt;");

  const safeObj = stripNoSqlOperators({
    email: "user@erp.local",
    $gt: "",
    nested: { "user.role": "super_admin", ok: 1 },
  });
  assert.deepEqual(safeObj, { email: "user@erp.local", nested: { ok: 1 } });

  assert.equal(isAllowedOrigin("https://erp.example.com", "erp.example.com"), true);
  assert.equal(isAllowedOrigin("https://evil.example.com", "erp.example.com"), false);
  assert.equal(isAllowedOrigin(null, "erp.example.com"), true);
});
