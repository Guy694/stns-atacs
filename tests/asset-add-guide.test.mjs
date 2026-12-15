import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const guide = loadTs("lib/help/asset-add-guide.ts");
const { ASSET_CREATE_CLASS_OPTIONS } = loadTs("lib/asset-classes.ts");
const { ASSET_DETAIL_FIELDS, DETAIL_COLUMNS } = loadTs("lib/asset-details.ts");
const { IMPORT_COLUMNS, IMPORT_HEADERS } = loadTs("lib/asset-import-columns.ts");
const { parseAssetFields } = loadTs("lib/asset-input.ts");

const camel = (column) => column.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
function rowToFields(row) {
  const fields = {};
  for (const [column, value] of Object.entries(row)) {
    if (!value || ["id", "work_group_id", "work_group_name"].includes(column)) continue;
    fields[DETAIL_COLUMNS.includes(column) ? `detail_${column}` : column === "subtype_id" ? "subtypeId" : camel(column)] = value;
  }
  return fields;
}

test("คู่มือครอบคลุมครุภัณฑ์ทุกประเภทที่เพิ่มได้ ตามลำดับเอกสาร", () => {
  assert.deepEqual(Array.from(guide.ASSET_ADD_GUIDE, (item) => item.value), Array.from(ASSET_CREATE_CLASS_OPTIONS, (option) => option.value));
  for (const item of guide.ASSET_ADD_GUIDE) {
    assert.ok(item.examples.length >= 2, `${item.value} ต้องมีตัวอย่างสิ่งของ`);
    assert.ok(item.formSteps.length >= 2 && item.formSteps.every((line) => line.length > 10), `${item.value} ต้องมีขั้นตอนกรอกเฉพาะประเภท`);
    assert.ok(item.lifeRates.length >= 1, `${item.value} ต้องแสดงอายุการใช้งานตามตาราง`);
    assert.deepEqual(Array.from(item.detailFields, (field) => field.key), Array.from(ASSET_DETAIL_FIELDS[item.value] ?? [], (field) => field.key));
  }
});

test("แถวตัวอย่าง CSV ของทุกประเภทใช้คอลัมน์จริงและผ่านการตรวจของระบบ", () => {
  for (const item of guide.ASSET_ADD_GUIDE) {
    assert.equal(item.csvSample.asset_class, item.value);
    assert.ok(item.csvSample.asset_name);
    for (const column of Object.keys(item.csvSample)) assert.ok(IMPORT_HEADERS.includes(column), `${item.value}: ไม่มีคอลัมน์ ${column}`);
    const detailKeys = Object.keys(item.csvSample).filter((column) => DETAIL_COLUMNS.includes(column));
    const allowed = new Set((ASSET_DETAIL_FIELDS[item.value] ?? []).map((field) => field.key));
    for (const key of detailKeys) assert.ok(allowed.has(key), `${item.value}: ${key} ไม่ใช่ข้อมูลเฉพาะของประเภทนี้`);
    assert.doesNotThrow(() => parseAssetFields(rowToFields(item.csvSample)), `${item.value}: แถวตัวอย่างนำเข้าไม่ผ่าน`);
    const row = guide.assetClassSampleRow(item.value);
    assert.equal(row.length, IMPORT_HEADERS.length);
    assert.equal(row[IMPORT_HEADERS.indexOf("asset_class")], item.value);
  }
  assert.equal(guide.assetClassSampleRow("NotAClass"), null);
});

test("คู่มือ CSV และขั้นตอนฟอร์มครบตั้งแต่เตรียมไฟล์จนตรวจผล", () => {
  assert.ok(guide.FORM_STEPS.length >= 6);
  assert.ok(guide.CSV_STEPS.length >= 6);
  for (const step of [...guide.FORM_STEPS, ...guide.CSV_STEPS]) {
    assert.ok(step.title.length > 3);
    assert.ok(step.details.length >= 1 && step.details.every((line) => line.length > 10), step.title);
  }
  assert.ok(guide.IMPORT_ERRORS.length >= 8);
  for (const entry of guide.IMPORT_ERRORS) assert.ok(entry.message && entry.fix.length > 10, entry.message);
});

test("คำอธิบายคอลัมน์ตรงกับค่าที่ระบบรับจริง", () => {
  const column = (name) => IMPORT_COLUMNS.find((item) => item.column === name);
  assert.match(column("windows_license_status").allowed, /Pirated/);
  assert.doesNotMatch(column("windows_license_status").allowed, /NotGenuine|Unknown/);
  assert.doesNotMatch(column("current_status").allowed, /Disposed|Lost/);
  assert.doesNotThrow(() => parseAssetFields({ assetName: "PC", assetClass: "IT", assetCategory: "Hardware", deviceType: "Desktop", windowsLicenseStatus: "Pirated", moneyInterfaceType: "Interface" }));
});

test("ข้อความผิดพลาดในคู่มือตรงกับข้อความที่ระบบแจ้งจริง (กันคู่มือล้าสมัย)", async () => {
  const { readFile } = await import("node:fs/promises");
  const { IMPORT_ERRORS: errors } = loadTs("lib/help/asset-add-guide.ts");
  const files = ["lib/asset-input.ts", "lib/asset-import-check.ts", "lib/asset-details.ts", "lib/asset-policy.ts", "lib/acquisition-options.ts", "app/api/import/assets/route.ts"];
  const source = (await Promise.all(files.map((file) => readFile(new URL(`../${file}`, import.meta.url), "utf8"))))
    .join("\n")
    .replaceAll("${MONEY_INTERFACE_TYPE_TITLE}", "ประเภทการนำเข้าข้อมูลเงิน");
  for (const item of errors) {
    for (const part of item.message.split(/…| \/ /).map((text) => text.trim()).filter(Boolean)) {
      assert.ok(source.includes(part), `ข้อความในคู่มือไม่พบในระบบ: "${part}" (${item.message})`);
    }
  }
});
