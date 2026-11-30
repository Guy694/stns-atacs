import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { parseAssetFields } = loadTs("lib/asset-input.ts");
const options = loadTs("lib/acquisition-options.ts");
const { IMPORT_COLUMNS, IMPORT_HEADERS, IMPORT_REQUIRED_RULES } = loadTs("lib/asset-import-columns.ts");
const { QUALITY_CHECKS } = loadTs("lib/data-quality.ts");

const base = { assetName: "โต๊ะ", assetClass: "Office" };

test("ประเภทการนำเข้าข้อมูลเงินมี 2 แบบ และรับทั้งรหัสกับชื่อที่พิมพ์ต่างกัน", () => {
  assert.deepEqual(Array.from(options.MONEY_INTERFACE_TYPES, (item) => item.value), ["Interface", "NonInterface"]);
  assert.equal(options.MONEY_INTERFACE_TYPE_TITLE, "ประเภทการนำเข้าข้อมูลเงิน");
  for (const raw of ["NonInterface", "Non-Interface", "non interface", " NON-INTERFACE "]) assert.equal(options.parseMoneyInterfaceType(raw), "NonInterface");
  assert.equal(options.parseMoneyInterfaceType("interface"), "Interface");
  assert.equal(options.parseMoneyInterfaceType(""), "");
  assert.throws(() => options.parseMoneyInterfaceType("GFMIS"), /Interface/);
  assert.equal(options.moneyInterfaceTypeLabel("NonInterface"), "Non-Interface");
});

test("แหล่งเงินกลับเป็นแบบเดิม ไม่มีตัวเลือกย่อยของเงินงบประมาณ", () => {
  assert.deepEqual(Array.from(options.FUNDING_SOURCES, (item) => item.value), ["Budget", "Maintenance", "Fund", "Donation", "Other"]);
  assert.equal(options.BUDGET_FUNDING_SOURCE, undefined);
});

test("ประเภทการนำเข้าข้อมูลเงินเป็นช่องแยก จำเป็นทุกรายการ ไม่ขึ้นกับแหล่งเงิน", () => {
  for (const fundingSource of [undefined, "", "Budget", "Maintenance", "Donation"]) {
    const fields = fundingSource === undefined ? base : { ...base, fundingSource };
    assert.throws(() => parseAssetFields(fields), /ประเภทการนำเข้าข้อมูลเงิน/, `funding=${fundingSource}`);
    assert.equal(parseAssetFields({ ...fields, moneyInterfaceType: "Non-Interface" }).moneyInterfaceType, "NonInterface");
  }
  // ค่าที่เลือกไว้ไม่ถูกล้างเมื่อเปลี่ยนแหล่งเงิน
  const saved = { ...base, fundingSource: "Budget", moneyInterfaceType: "Interface" };
  assert.equal(parseAssetFields({ fundingSource: "Maintenance" }, saved).moneyInterfaceType, undefined);
  assert.doesNotThrow(() => parseAssetFields({ fundingSource: "Maintenance" }, saved));
});

test("รายการเดิมที่ยังไม่ระบุต้องเลือกเมื่อแก้ไข", () => {
  const legacy = { ...base, fundingSource: "Maintenance", moneyInterfaceType: null };
  assert.throws(() => parseAssetFields({ ownerName: "ก" }, legacy), /ประเภทการนำเข้าข้อมูลเงิน/);
  assert.doesNotThrow(() => parseAssetFields({ ownerName: "ก", moneyInterfaceType: "Interface" }, legacy));
  assert.throws(() => parseAssetFields({ moneyInterfaceType: "" }, { ...legacy, moneyInterfaceType: "Interface" }), /ประเภทการนำเข้าข้อมูลเงิน/);
});

test("คอลัมน์ CSV เป็นข้อมูลจำเป็นแยก ต่อท้ายไฟล์ และอยู่ในสรุปข้อมูลที่ต้องกรอก", () => {
  assert.equal(IMPORT_HEADERS.at(-1), "money_interface_type");
  assert.ok(!IMPORT_HEADERS.includes("budget_interface_type"));
  const column = IMPORT_COLUMNS.find((item) => item.column === "money_interface_type");
  assert.equal(column.requirement, "required");
  assert.equal(column.label, "ประเภทการนำเข้าข้อมูลเงิน");
  assert.doesNotMatch(column.note ?? "", /Budget|เงินงบประมาณ/);
  const rule = IMPORT_REQUIRED_RULES.find((item) => item.columns.includes("money_interface_type"));
  assert.deepEqual([...rule.columns], ["money_interface_type"]);
  assert.doesNotMatch(rule.when, /Budget|เงินงบประมาณ/);
  for (const item of IMPORT_REQUIRED_RULES) for (const name of item.columns) assert.ok(IMPORT_HEADERS.includes(name), name);
  for (const item of IMPORT_COLUMNS.filter((entry) => entry.requirement !== "optional" && entry.requirement !== "key")) {
    assert.ok(IMPORT_REQUIRED_RULES.some((entry) => entry.columns.includes(item.column)), `${item.column} ไม่มีเงื่อนไข`);
  }
});

test("หน้าตรวจความครบถ้วนนับทุกรายการที่ยังไม่ระบุประเภทการนำเข้าข้อมูลเงิน", () => {
  const check = QUALITY_CHECKS.find((item) => item.key === "moneyType");
  assert.equal(check.label, "ประเภทการนำเข้าข้อมูลเงิน");
  assert.equal(check.applies, undefined);
  assert.match(check.missing, /money_interface_type/);
});
