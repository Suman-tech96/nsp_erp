import test from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import {
  createSignedDownloadUrl,
  validateDocumentFile,
  verifySignedDownload,
} from "../src/lib/storage/s3.ts";
import {
  resolveCloudinaryResourceType,
  signCloudinaryParams,
} from "../src/lib/storage/cloudinary.ts";

test("Phase 7 Document File Size & Extension Guard", () => {
  assert.equal(validateDocumentFile("syllabus.pdf", 1024 * 500).valid, true);
  assert.equal(validateDocumentFile("photo.jpg", 1024 * 100).valid, true);
  assert.equal(validateDocumentFile("malware.exe", 1024).valid, false);
  assert.equal(validateDocumentFile("oversize.pdf", 11 * 1024 * 1024).valid, false);
});

test("Phase 7 Expiring Signed Download URL Verification", () => {
  const signed = createSignedDownloadUrl("docs/123_syllabus.pdf", 300);
  assert.equal(
    verifySignedDownload("docs/123_syllabus.pdf", signed.expiresAt, signed.signature),
    true
  );
  assert.equal(
    verifySignedDownload("docs/other.pdf", signed.expiresAt, signed.signature),
    false
  );
  assert.equal(
    verifySignedDownload("docs/123_syllabus.pdf", Math.floor(Date.now() / 1000) - 10, signed.signature),
    false
  );
});

test("Phase 7 Excel Report Generation", () => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet([{ Category: "Normal Students", Count: 42 }]);
  XLSX.utils.book_append_sheet(wb, ws, "Report");
  const buf = Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  assert.ok(buf.length > 0);
});

test("Cloudinary Resource Type & SHA-1 Signature", () => {
  assert.equal(resolveCloudinaryResourceType("notes.pdf", "application/pdf"), "raw");
  assert.equal(resolveCloudinaryResourceType("avatar.png", "image/png"), "image");
  const sig1 = signCloudinaryParams({ timestamp: 1700000000, folder: "erp/docs" }, "secret123");
  const sig2 = signCloudinaryParams({ folder: "erp/docs", timestamp: 1700000000 }, "secret123");
  assert.equal(sig1, sig2);
  assert.equal(sig1.length, 40);
});
