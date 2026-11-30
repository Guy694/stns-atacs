import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const columns = loadTs("lib/asset-import-columns.ts");
const { checkImportRows, describeImportIssue } = loadTs("lib/asset-import-check.ts");

const THAI = /[\u0E00-\u0E7F]/;

test("หัวคอลัมน์ไฟล์ต้นแบบเป็นภาษาไทย ไม่ซ้ำ และบอกช่องจำเป็นด้วย *", () => {
  const { IMPORT_COLUMNS, IMPORT_HEADERS, IMPORT_THAI_HEADERS } = columns;
  assert.equal(IMPORT_THAI_HEADERS.length, IMPORT_HEADERS.length);
  assert.equal(new Set(IMPORT_THAI_HEADERS.map((header) => header.replace("*", "").trim())).size, IMPORT_THAI_HEADERS.length, "หัวคอลัมน์ไทยซ้ำกัน");
  for (const header of IMPORT_THAI_HEADERS) {
    assert.match(header, THAI, `${header} ไม่ใช่ภาษาไทย`);
    assert.ok(!IMPORT_HEADERS.includes(header));
  }
  for (const column of IMPORT_COLUMNS) {
    assert.equal(column.header.endsWith("*"), column.requirement === "required", column.column);
  }
  assert.equal(columns.importHeaderOf("asset_name"), "ชื่อครุภัณฑ์ *");
  assert.equal(columns.importHeaderOf("money_interface_type"), "ประเภทการนำเข้าข้อมูลเงิน *");
});

test("อ่านไฟล์ได้ทั้งหัวคอลัมน์ไทยและรหัสเดิม และแจ้งคอลัมน์ที่ไม่รู้จัก", () => {
  const { normalizeImportRows, resolveImportHeader } = columns;
  assert.equal(resolveImportHeader("ชื่อครุภัณฑ์ *"), "asset_name");
  assert.equal(resolveImportHeader("  ชื่อครุภัณฑ์  "), "asset_name");
  assert.equal(resolveImportHeader("asset_name"), "asset_name");
  assert.equal(resolveImportHeader("ASSET_NAME"), "asset_name");
  assert.equal(resolveImportHeader("เลขครุภัณฑ์"), "asset_registration_no");
  assert.equal(resolveImportHeader("ราคา"), null);
  const { rows, unknownColumns } = normalizeImportRows([{ "ชื่อครุภัณฑ์ *": "โต๊ะ", "รหัสสินทรัพย์": "A1", serial_number: "S1", "ราคา": "10" }]);
  assert.deepEqual({ ...rows[0] }, { asset_name: "โต๊ะ", asset_accounting_code: "A1", serial_number: "S1" });
  assert.deepEqual([...unknownColumns], ["ราคา"]);
});

const empty = () => ({ hasWorkGroups: false, existingById: new Map(), dbRegistration: new Map(), dbAccounting: new Map(), dbSerial: new Map() });
const ok = { asset_name: "โต๊ะ", money_interface_type: "Interface" };

test("แจ้งข้อมูลจำเป็นที่ขาดทุกช่องในแถวเดียว", () => {
  const issues = checkImportRows([
    ok,
    { asset_class: "IT", device_type: "Desktop" },
    { asset_name: "PC", device_type: "Notebook", money_interface_type: "NonInterface" },
  ], { ...empty(), hasWorkGroups: true });
  assert.deepEqual([...issues.map((issue) => issue.row)], [2, 3, 4]);
  assert.deepEqual([...issues[0].missing], ["กลุ่มงาน (รหัสกลุ่มงาน หรือ ชื่อกลุ่มงาน)"]);
  assert.deepEqual([...issues[1].missing], ["ชื่อครุภัณฑ์", "ประเภทการนำเข้าข้อมูลเงิน", "กลุ่มงาน (รหัสกลุ่มงาน หรือ ชื่อกลุ่มงาน)", "สถานะลิขสิทธิ์ Windows"]);
  assert.deepEqual([...issues[2].missing], ["กลุ่มงาน (รหัสกลุ่มงาน หรือ ชื่อกลุ่มงาน)", "สถานะลิขสิทธิ์ Windows"]);
  assert.match(describeImportIssue(issues[1]), /ข้อมูลจำเป็นไม่ครบ: ชื่อครุภัณฑ์, ประเภทการนำเข้าข้อมูลเงิน/);
  // แถวที่ครบไม่ถูกแจ้ง
  assert.equal(checkImportRows([ok, { ...ok, work_group_name: "ธุรการ" }], empty()).length, 0);
});

test("รายการเดิม (มี id) ใช้ค่าที่บันทึกไว้แล้ว ไม่ต้องกรอกซ้ำ", () => {
  const existingById = new Map([[7, { id: 7, moneyInterfaceType: "Interface", workGroupId: 3, assetClass: "IT", assetCategory: "Hardware", deviceType: "Desktop", windowsLicenseStatus: "Genuine" }], [8, { id: 8, moneyInterfaceType: null, workGroupId: null, assetClass: "Office" }]]);
  const issues = checkImportRows([{ id: "7", asset_name: "PC" }, { id: "8", asset_name: "โต๊ะ" }], { ...empty(), hasWorkGroups: true, existingById });
  assert.deepEqual([...issues.map((issue) => [issue.row, [...issue.missing]])], [[3, ["ประเภทการนำเข้าข้อมูลเงิน", "กลุ่มงาน (รหัสกลุ่มงาน หรือ ชื่อกลุ่มงาน)"]]]);
});

test("ตรวจข้อมูลซ้ำจากรหัสทั้งในไฟล์และในระบบ", () => {
  const ctx = {
    ...empty(),
    dbRegistration: new Map([["REG-1", { id: 50, deleted: false }], ["REG-OLD", { id: 51, deleted: true }], ["REG-SELF", { id: 7, deleted: false }]]),
    dbAccounting: new Map([["ACC-1", [60]]]),
    dbSerial: new Map([["SN-1", [70]]]),
    existingById: new Map([[7, { id: 7, moneyInterfaceType: "Interface" }]]),
  };
  const issues = checkImportRows([
    { ...ok, asset_registration_no: "REG-1" },
    { ...ok, asset_registration_no: "REG-OLD" },
    { ...ok, id: "7", asset_registration_no: "REG-SELF" },
    { ...ok, asset_registration_no: "REG-2", asset_accounting_code: "ACC-2" },
    { ...ok, asset_registration_no: " REG-2 ", asset_accounting_code: "ACC-2" },
    { ...ok, asset_accounting_code: "ACC-1", serial_number: "SN-1" },
    { ...ok, serial_number: "-" },
    { ...ok, serial_number: "-" },
    { ...ok, id: "7" },
  ], ctx);
  const byRow = Object.fromEntries(issues.map((issue) => [issue.row, [...issue.duplicates].join(" | ")]));
  assert.match(byRow[2], /เลขครุภัณฑ์ REG-1 มีในระบบแล้ว/);
  assert.match(byRow[3], /เลขครุภัณฑ์ REG-OLD เคยใช้กับรายการที่ถูกลบ/);
  assert.doesNotMatch(byRow[4], /เลขครุภัณฑ์/, "แก้ไขรายการเดิมด้วยเลขของตัวเองไม่ถือว่าซ้ำ");
  assert.match(byRow[4], /รหัสอ้างอิงในระบบ 7 ซ้ำกับแถว 10 ในไฟล์/);
  assert.match(byRow[5], /เลขครุภัณฑ์ REG-2 ซ้ำกับแถว 6 ในไฟล์/);
  assert.match(byRow[5], /รหัสสินทรัพย์ ACC-2 ซ้ำกับแถว 6 ในไฟล์/);
  assert.match(byRow[6], /ซ้ำกับแถว 5 ในไฟล์/);
  assert.match(byRow[7], /รหัสสินทรัพย์ ACC-1 มีในระบบแล้ว/);
  assert.match(byRow[7], /หมายเลขเครื่อง SN-1 มีในหน่วยบริการนี้แล้ว/);
  assert.equal(byRow[8], undefined, "ค่าว่างแทน Serial เช่น - ไม่ถือว่าซ้ำ");
  assert.equal(byRow[9], undefined);
  assert.match(byRow[10], /รหัสอ้างอิงในระบบ 7 ซ้ำกับแถว 4 ในไฟล์/);
  assert.match(describeImportIssue(issues.find((issue) => issue.row === 2)), /^ข้อมูลซ้ำ: /);
});
