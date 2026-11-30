import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { parseAssetFields } = loadTs("lib/asset-input.ts");
const options = loadTs("lib/acquisition-options.ts");
const { IMPORT_COLUMNS, IMPORT_HEADERS, IMPORT_REQUIRED_RULES } = loadTs("lib/asset-import-columns.ts");
const { QUALITY_CHECKS } = loadTs("lib/data-quality.ts");

const base = { assetName: "โต๊ะ", assetClass: "Office" };

test("ประเภทการนำเข้าข้อมูลเงินมี 2 แบบ และรับทั้งรหัสกับชื่อที่พิมพ์ต่างกัน", () => {
  assert.deepEqual(Array.from(options.BUDGET_INTERFACE_TYPES, (item) => item.value), ["Interface", "NonInterface"]);
  assert.equal(options.BUDGET_INTERFACE_TYPE_TITLE, "ประเภทการนำเข้าข้อมูลเงิน");
  for (const raw of ["NonInterface", "Non-Interface", "non interface", " NON-INTERFACE "]) assert.equal(options.parseBudgetInterfaceType(raw), "NonInterface");
  assert.equal(options.parseBudgetInterfaceType("interface"), "Interface");
  assert.equal(options.parseBudgetInterfaceType(""), "");
  assert.throws(() => options.parseBudgetInterfaceType("GFMIS"), /Interface/);
  assert.equal(options.budgetInterfaceTypeLabel("NonInterface"), "Non-Interface");
});

test("เงินงบประมาณต้องเลือก Interface หรือ Non-Interface ทั้งรายการใหม่และรายการที่แก้ไข", () => {
  assert.throws(() => parseAssetFields({ ...base, fundingSource: "Budget" }), /ประเภทการนำเข้าข้อมูลเงิน/);
  assert.equal(parseAssetFields({ ...base, fundingSource: "Budget", budgetInterfaceType: "Non-Interface" }).budgetInterfaceType, "NonInterface");
  // รายการเดิมที่เป็นเงินงบประมาณแต่ยังไม่ระบุ ต้องเลือกเมื่อแก้ไข
  const legacy = { assetName: "โต๊ะ", assetClass: "Office", fundingSource: "Budget", budgetInterfaceType: null };
  assert.throws(() => parseAssetFields({ ownerName: "ก" }, legacy), /ประเภทการนำเข้าข้อมูลเงิน/);
  assert.doesNotThrow(() => parseAssetFields({ ownerName: "ก" }, { ...legacy, budgetInterfaceType: "Interface" }));
  // รายการที่ไม่ใช่เงินงบประมาณไม่ถูกบังคับ
  assert.doesNotThrow(() => parseAssetFields({ ownerName: "ก" }, { assetName: "โต๊ะ", assetClass: "Office" }));
  assert.doesNotThrow(() => parseAssetFields({ ...base, fundingSource: "Maintenance" }));
});

test("แหล่งเงินอื่นไม่เก็บประเภทการนำเข้าข้อมูลเงินค้างไว้", () => {
  assert.equal(parseAssetFields({ ...base, fundingSource: "Maintenance", budgetInterfaceType: "Interface" }).budgetInterfaceType, "");
  const budget = { assetName: "โต๊ะ", assetClass: "Office", fundingSource: "Budget", budgetInterfaceType: "Interface" };
  assert.equal(parseAssetFields({ fundingSource: "Donation" }, budget).budgetInterfaceType, "");
  assert.equal(parseAssetFields({ fundingSource: "" }, budget).budgetInterfaceType, "");
});

test("คอลัมน์ CSV ใหม่ต่อท้ายไฟล์ และสรุปข้อมูลที่จำเป็นชัดเจน", () => {
  assert.equal(IMPORT_HEADERS.at(-1), "budget_interface_type");
  const column = IMPORT_COLUMNS.find((item) => item.column === "budget_interface_type");
  assert.equal(column.requirement, "conditional");
  assert.equal(column.label, "ประเภทการนำเข้าข้อมูลเงิน");
  assert.match(column.allowed, /Interface/);
  assert.match(column.allowed, /NonInterface/);
  for (const name of ["asset_name", "work_group_id", "windows_license_status", "budget_interface_type"]) {
    assert.ok(IMPORT_REQUIRED_RULES.some((rule) => rule.columns.includes(name)), `ไม่มีกฎของ ${name}`);
  }
  for (const rule of IMPORT_REQUIRED_RULES) {
    assert.ok(rule.when.length > 3 && rule.columns.length > 0);
    for (const name of rule.columns) assert.ok(IMPORT_HEADERS.includes(name), name);
  }
  // คอลัมน์ที่จำเป็นบางกรณีทุกคอลัมน์ต้องบอกเงื่อนไขในกฎสรุป
  for (const item of IMPORT_COLUMNS.filter((entry) => entry.requirement === "conditional")) {
    assert.ok(IMPORT_REQUIRED_RULES.some((rule) => rule.columns.includes(item.column)), `${item.column} ไม่มีเงื่อนไข`);
  }
});

test("หน้าตรวจความครบถ้วนนับรายการเงินงบประมาณที่ยังไม่ระบุประเภทการนำเข้าข้อมูลเงิน", () => {
  const check = QUALITY_CHECKS.find((item) => item.key === "budgetType");
  assert.ok(check);
  assert.equal(check.label, "ประเภทการนำเข้าข้อมูลเงิน");
  assert.match(check.applies, /funding_source = 'Budget'/);
  assert.match(check.missing, /budget_interface_type/);
});
