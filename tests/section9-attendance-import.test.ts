import test from "node:test";
import assert from "node:assert/strict";
import { parsePagination } from "../src/lib/api/pagination.ts";
import { parseSpreadsheetBuffer } from "../src/lib/utils/csv-excel.ts";
import { maskMobile } from "../src/lib/utils/mask.ts";

test("Section 9.7 Bulk CSV Import Parsing & Normalization", () => {
  const csv = [
    "Name, Email , Address, BirthDate, Type",
    "Riya Das, riya@erp.local, Puri, 2012-03-14, normal",
    "Kabir Sen, kabir@erp.local, Cuttack, 2011-08-22, course",
  ].join("\n");

  const rows = parseSpreadsheetBuffer(Buffer.from(csv, "utf8"));
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, "Riya Das");
  assert.equal(rows[0].email, "riya@erp.local");
  assert.equal(rows[1].type, "course");
});

test("Section 9.4 & 9.7 DPDP PII Mobile Masking", () => {
  assert.equal(maskMobile("9876543210"), "******3210");
  assert.equal(maskMobile("1234"), "****");
  assert.equal(maskMobile(null), "");
});

test("Section 9 Performance: Pagination Clamping (max 100)", () => {
  const p1 = parsePagination(new URLSearchParams("page=2&limit=500"));
  assert.equal(p1.page, 2);
  assert.equal(p1.limit, 100);
  assert.equal(p1.skip, 100);

  const p2 = parsePagination(new URLSearchParams("page=-3&limit=0"));
  assert.equal(p2.page, 1);
  assert.equal(p2.limit, 50);
  assert.equal(p2.skip, 0);
});
