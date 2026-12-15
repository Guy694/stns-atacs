import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { buildValuationSheet, filterValuationAssets } = loadTs("lib/valuation-sheet.ts");

const computer = (id, facilityId, overrides = {}) => ({
  id, assetName: `PC ${id}`, assetClass: "IT", assetCategory: "Hardware", deviceType: "คอมพิวเตอร์",
  subtypeName: "เครื่องคอมพิวเตอร์", purchasePrice: 30000, purchaseDate: "2022-10-01",
  currentStatus: "Active", facilityId, facilityName: `หน่วย ${facilityId}`, ...overrides,
});

test("กรองตามประเภทและหน่วยงาน", () => {
  const assets = [computer(1, 1), computer(2, 2), computer(3, 1, { assetClass: "Office" })];
  assert.equal(filterValuationAssets(assets, {}).length, 3);
  assert.equal(filterValuationAssets(assets, { facilityId: 1 }).length, 2);
  assert.equal(filterValuationAssets(assets, { assetClass: "IT", facilityId: 1 }).length, 1);
});

test("ยอดรวมแยกหน่วยงานรวมกันเท่ากับยอดรวมทั้งหมด", () => {
  const assets = [computer(1, 1), computer(2, 2), computer(3, 2)];
  const { report, byFacility } = buildValuationSheet(assets, 2567, "2026-09-29");
  assert.equal(byFacility.length, 2);
  const sum = byFacility.reduce((acc, row) => acc + row.totals.bookValue, 0);
  assert.equal(Math.round(sum * 100), Math.round(report.totals.bookValue * 100));
  assert.equal(report.totals.count, 3);
});

test("ไฟล์ CSV ทะเบียนค่าเสื่อมใช้หัวคอลัมน์และค่าสถานะภาษาไทย", () => {
  const { valuationCsvHeader, valuationCsvRow } = loadTs("lib/valuation-sheet.ts");
  const header = [...valuationCsvHeader(2570)];
  assert.equal(header[0], "รหัสอ้างอิงในระบบ");
  assert.ok(header.includes("ค่าเสื่อมราคาปีงบ 2570"));
  assert.ok(header.every((label) => /[ก-๙]/.test(label)), header.join(","));
  const row = [...valuationCsvRow({
    asset: { id: 7, assetRegistrationNo: "R-1", assetName: "โต๊ะ", facilityName: "รพ.สต.ก", assetClass: "Office", currentStatus: "Active" },
    valuation: { status: "ok", startDate: "2020-01-01", cost: 10000, life: { years: 5, source: "schedule", categoryLabel: "ครุภัณฑ์สำนักงาน" }, annualDepreciation: 2000, accumulated: 9999, bookValue: 1, fullyDepreciatedOn: "2024-12-31" },
    depreciationThisYear: 0,
  }, "2026-12-15")];
  assert.equal(row.length, header.length);
  assert.equal(row[6], "พร้อมใช้งาน");
  assert.equal(row[10], "ตามตารางอายุการใช้งาน");
});
