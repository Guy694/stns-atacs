import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { loadTs } from "./helpers/load-ts.mjs";

function load(file, dependencies) {
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  vm.runInNewContext(source, { exports, Buffer, File, Error, Math, Number, process: { env: {} }, require(id) {
    if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`);
    return dependencies[id];
  } });
  return exports;
}
const permissions = load("../lib/permissions.ts", { "server-only": {} });
const officer = { id: 1, fullName: "Officer", role: "officer", facilityId: 10, managedAssetFacilityIds: [20] };

function setup({ user = officer, create = true, update = true, existingFacility = 10, existingAsset = {}, workGroups = [], existingDeleted = false, deletedRegistration = false } = {}) {
  const writes = [];
  const options = [];
  const alerts = [];
  const audits = [];
  const noop = async () => {};
  const route = load("../app/api/import/assets/route.ts", {
    "@/lib/spreadsheet-parse": loadTs("lib/spreadsheet-parse.ts"),
    "@/lib/local-date": loadTs("lib/local-date.ts"),
    "@/lib/schema-errors": loadTs("lib/schema-errors.ts"),
    "@/lib/asset-details": loadTs("lib/asset-details.ts"),
    "@/lib/asset-import-columns": loadTs("lib/asset-import-columns.ts"),
    "@/lib/asset-import-check": loadTs("lib/asset-import-check.ts"),
    "@/lib/request-guards": loadTs("lib/request-guards.ts", {}, { Headers }),
    "next/server": { NextResponse: Response },
    "next/cache": { revalidatePath: () => {} },
    "@/lib/asset-input": loadTs("lib/asset-input.ts"),
    "@/lib/asset-policy": loadTs("lib/asset-policy.ts"),
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/permissions": permissions,
    "@/lib/role-permissions": { hasPermission: async (_, key) => key === "assets.create" ? create : update },
    "@/lib/security": { readRequestIp: () => "test", recordSecurityEvent: noop },
    "@/lib/audit": { writeAuditLog: async (input) => audits.push(input), writeAuditLogSafe: async (input) => audits.push(input) },
    "@/lib/asset-soft-delete": { hasAssetSoftDelete: async () => true, assetNotDeletedSql: async (alias) => `${alias}.deleted_at IS NULL` },
    "@/lib/telegram": { notifyTelegramSafe: async (input) => alerts.push(input) },
    "@/lib/asset-status-history": { recordAssetStatusHistory: noop },
    "@/lib/windows-license": { isComputerDeviceType: () => false, WINDOWS_LICENSE_STATUS_VALUES: ["Genuine", "Pirated"] },
    "@/lib/mysql": { selectRows: async (sql) => {
      if (sql.includes("WHERE a.id = ?") && existingDeleted) return [];
      if (sql.includes("WHERE a.asset_registration_no = ?")) return deletedRegistration ? [{ id: 3, deleted: 1 }] : [];
      if (sql.includes("WHERE a.id IN (") && !existingDeleted) {
        return [{ id: 7, facility_id: existingFacility, current_status: "Active", asset_class: "IT", asset_category: "Hardware", asset_name: "Existing printer", money_interface_type: "Interface", ...existingAsset }];
      }
      if (sql.includes("WHERE a.id = ?")) {
        return [{ id: 7, facility_id: existingFacility, current_status: "Active", asset_class: "IT", asset_category: "Hardware", asset_name: "Existing printer", money_interface_type: "Interface", ...existingAsset }];
      }
      if (sql.includes("facility_work_groups")) return workGroups;
      return [];
    } },
    "@/lib/assets": {
      findOrCreateSurvey: async (id) => { writes.push(["survey", id]); return 1; },
      createAsset: async (input, option) => { writes.push(["create", input]); options.push(option); return { insertId: 8 }; },
      updateAsset: async (id, input, option) => { writes.push(["update", id, input]); options.push(option); },
    },
  });
  async function request({ facility = 10, csv = "asset_name\nPrinter", invalidFile = false, malformed = false, moneyType = "Interface", mode, headers = {} } = {}) {
    // ประเภทการนำเข้าข้อมูลเงินจำเป็นทุกแถว เติมให้ทุกแถวเว้นแต่เทสต์ระบุเอง (moneyType: null)
    if (moneyType !== null && csv && !csv.split("\n")[0].includes("money_interface_type")) {
      csv = csv.split("\n").map((line, index) => `${line},${index === 0 ? "money_interface_type" : moneyType}`).join("\n");
    }
    const form = new FormData();
    form.set("facilityId", String(facility));
    if (mode) form.set("mode", mode);
    form.set("file", invalidFile ? "not a file" : new File([csv], "assets.csv"));
    const response = await route.POST({ headers: new Headers(headers), nextUrl: new URL("http://localhost/api/import/assets"),
      formData: async () => { if (malformed) throw new Error("bad form"); return form; } });
    return { status: response.status, body: await response.json() };
  }
  return { request, writes, alerts, audits, options };
}

test("officer imports into own and additionally managed facilities", async () => {
  for (const facility of [10, 20]) {
    const ctx = setup();
    const result = await ctx.request({ facility });
    assert.equal(result.status, 200);
    assert.equal(result.body.created, 1);
    assert.equal(ctx.writes.find(([action]) => action === "create")[1].updatedBy, "Officer");
  }
});

test("anonymous, viewer, unassigned and out-of-scope users cannot import", async () => {
  for (const [user, facility, status] of [[null, 10, 401], [{ ...officer, role: "viewer" }, 10, 403],
    [{ ...officer, facilityId: null, managedAssetFacilityIds: [] }, 10, 403], [officer, 30, 403]]) {
    const ctx = setup({ user });
    assert.equal((await ctx.request({ facility })).status, status);
    assert.equal(ctx.writes.length, 0);
  }
});

test("revoked create and update permissions reject before any database mutation", async () => {
  const ctx = setup({ create: false, update: false });
  assert.equal((await ctx.request()).status, 403);
  assert.equal(ctx.writes.length, 0);
});

test("per-row create/update permissions and facility boundaries are enforced", async () => {
  const csv = "id,asset_name\n,New printer\n7,Existing printer";
  for (const [options, created, updated] of [
    [{ create: true, update: false }, 1, 0],
    [{ create: false, update: true }, 0, 1],
    [{ existingFacility: 20 }, 1, 0],
  ]) {
    const ctx = setup(options);
    const { body } = await ctx.request({ csv });
    assert.equal(body.created, created);
    assert.equal(body.updated, updated);
    assert.equal(body.skipped, 1);
  }
});

test("malformed form bodies and non-file uploads return 400", async () => {
  for (const options of [{ invalidFile: true }, { malformed: true }]) {
    const ctx = setup();
    assert.equal((await ctx.request(options)).status, 400);
    assert.equal(ctx.writes.length, 0);
    assert.equal(ctx.alerts.length, 0);
  }
});

test("CSV import sends one summary with successful and skipped record counts", async () => {
  const ctx = setup();
  await ctx.request({ csv: "id,asset_name\n,New printer\n7,Existing printer\ninvalid,Bad printer" });
  assert.equal(ctx.alerts.length, 1);
  assert.equal(ctx.alerts[0].title, "สรุปการนำเข้าข้อมูล CSV");
  const details = ctx.alerts[0].details;
  assert.equal(details.จำนวนทั้งหมด, "3 record");
  assert.equal(details.นำเข้าสำเร็จ, "2 record");
  assert.equal(details.เพิ่มใหม่, "1 record");
  assert.equal(details.แก้ไข, "1 record");
  assert.equal(details.ข้ามหรือไม่สำเร็จ, "1 record");
  assert.equal(ctx.audits.length, 2);
  assert.ok(ctx.audits.every((entry) => entry.skipDataAlert));
});

test("CSV import reports zero successes when all records are rejected", async () => {
  const ctx = setup();
  await ctx.request({ csv: "id,asset_name\ninvalid,Bad printer" });
  assert.equal(ctx.alerts.length, 1);
  assert.equal(ctx.alerts[0].details.นำเข้าสำเร็จ, "0 record");
  assert.equal(ctx.alerts[0].details.ข้ามหรือไม่สำเร็จ, "1 record");
});

test("legacy CSV creates IT and updates non-IT without resetting its class or omitted fields", async () => {
  const ctx = setup({ existingAsset: { asset_class: "Vehicle", current_status: "Broken", asset_registration_no: "CAR-1", purchase_date: "2025-01-01", device_type: "Legacy car" } });
  const { body } = await ctx.request({ csv: "id,asset_name\n,New printer\n7,Renamed car" });
  assert.equal(body.created, 1);
  assert.equal(body.updated, 1);
  assert.equal(ctx.writes.find(([action]) => action === "create")[1].assetClass, "IT");
  const patch = ctx.writes.find(([action]) => action === "update")[2];
  assert.equal(patch.assetClass, "Vehicle");
  assert.equal(patch.assetRegistrationNo, "CAR-1");
  for (const field of ["currentStatus", "purchaseDate", "deviceType", "windowsLicenseStatus"]) assert.equal(patch[field], undefined);
});

test("CSV accepts every non-IT class without OS or license but rejects unknown explicit classes", async () => {
  const ctx = setup();
  const { body } = await ctx.request({ csv: "asset_name,asset_class\nDesk,Office\nECG,Medical\nCar,Vehicle\nBuilding,Building\nPump,Utility\nOther,Other\nWrong,Typo" });
  assert.equal(body.created, 6);
  assert.equal(body.skipped, 1);
  assert.equal(body.errors[0].row, 8);
});

test("CSV computer update preserves stored license when omitted; new computers still require one", async () => {
  const ctx = setup({ existingAsset: { device_type: "Desktop", windows_license_status: "Genuine" } });
  const { body } = await ctx.request({ csv: "id,asset_name,device_type\n7,Renamed PC,\n,New PC,Desktop" });
  assert.equal(body.updated, 1);
  assert.equal(body.created, 0);
  assert.equal(body.skipped, 1);
  assert.equal(ctx.writes.find(([action]) => action === "update")[2].windowsLicenseStatus, undefined);
});

test("CSV specific fields preserve omissions, support explicit clear and reject mismatched classes", async () => {
  const ctx = setup({ existingAsset: { asset_class: "Vehicle" } });
  // แก้ id เดียวกันสองครั้งต้องแยกไฟล์ (id ซ้ำในไฟล์เดียวถูกแจ้งเป็นข้อมูลซ้ำ)
  const first = await ctx.request({ csv: "id,asset_name,asset_class,license_plate,engine_number,subtype_id\n7,Car,Vehicle,กข1234,,\n,Desk,Office,invalid,," });
  const second = await ctx.request({ csv: "id,asset_name,asset_class,license_plate,engine_number,subtype_id\n7,Car,Vehicle,__CLEAR__,,__CLEAR__" });
  assert.equal(first.body.updated + second.body.updated, 2);
  assert.equal(first.body.skipped, 1);
  const patches = ctx.writes.filter(([action]) => action === "update").map(row => row[2]);
  assert.equal(patches[0].details.license_plate, "กข1234");
  assert.equal(patches[0].details.engine_number, undefined);
  assert.equal(patches[0].subtypeId, undefined);
  assert.equal(patches[1].details.license_plate, "");
  assert.equal(patches[1].subtypeId, null);
});

const WORK_GROUPS = [
  { id: 7, work_group_name: "งานธุรการ" },
  { id: 9, work_group_name: "งานเทคโนโลยีสารสนเทศ" },
];

test("กรอก work_group_name แทน work_group_id ได้ (ไม่สนช่องว่าง/ตัวพิมพ์)", async () => {
  const ctx = setup({ workGroups: WORK_GROUPS });
  const { body } = await ctx.request({ csv: "asset_name,work_group_name\nเครื่องพิมพ์, งานธุรการ " });
  assert.equal(body.created, 1, JSON.stringify(body.errors));
  assert.equal(ctx.writes.find(([action]) => action === "create")[1].workGroupId, 7);
});

test("work_group_id ชนะเมื่อกรอกมาทั้งสองช่อง", async () => {
  const ctx = setup({ workGroups: WORK_GROUPS });
  const { body } = await ctx.request({ csv: "asset_name,work_group_id,work_group_name\nเครื่องพิมพ์,9,งานธุรการ" });
  assert.equal(body.created, 1, JSON.stringify(body.errors));
  assert.equal(ctx.writes.find(([action]) => action === "create")[1].workGroupId, 9);
});

test("ชื่อกลุ่มงานที่ไม่มีจริงถูกปฏิเสธ พร้อมบอกรายชื่อที่ใช้ได้", async () => {
  const ctx = setup({ workGroups: WORK_GROUPS });
  const { body } = await ctx.request({ csv: "asset_name,work_group_name\nเครื่องพิมพ์,กลุ่มงานที่ไม่มีจริง" });
  assert.equal(body.created, 0);
  assert.match(body.errors[0].message, /ไม่พบกลุ่มงานชื่อ/);
  assert.match(body.errors[0].message, /งานธุรการ/);
});

test("หน่วยงานที่มีกลุ่มงานแต่ไม่กรอก ถูกปฏิเสธพร้อมบอกวิธีแก้", async () => {
  const ctx = setup({ workGroups: WORK_GROUPS });
  const { body } = await ctx.request({ csv: "asset_name\nเครื่องพิมพ์" });
  assert.equal(body.created, 0);
  assert.match(body.errors[0].message, /ข้อมูลจำเป็นไม่ครบ: กลุ่มงาน \(รหัสกลุ่มงาน หรือ ชื่อกลุ่มงาน\)/);
});

test("รายงานคอลัมน์ที่ระบบไม่รู้จัก เพื่อไม่ให้ข้อมูลหายเงียบ ๆ", async () => {
  const ctx = setup();
  const { body } = await ctx.request({ csv: "asset_name,asset_nane,ราคา\nเครื่องพิมพ์,สะกดผิด,1000" });
  assert.equal(body.created, 1);
  assert.ok(body.unknownColumns.includes("asset_nane"));
  assert.ok(body.unknownColumns.includes("ราคา"));
  assert.ok(!body.unknownColumns.includes("asset_name"));
});

test("SEC-11: ปฏิเสธไฟล์ที่ใหญ่เกินเพดาน ก่อนอ่านเนื้อไฟล์", async () => {
  const ctx = setup();
  const huge = "asset_name\n" + "เครื่องพิมพ์\n".repeat(400_000);
  const result = await ctx.request({ csv: huge });
  assert.equal(result.status, 413);
  assert.match(result.body.error, /ใหญ่เกิน/);
  assert.equal(ctx.writes.length, 0);
});

test("SEC-11: ปฏิเสธไฟล์ที่มีแถวเกินเพดาน", async () => {
  const ctx = setup();
  const rows = Array.from({ length: 5001 }, (_, index) => `เครื่องพิมพ์ ${index}`).join("\n");
  const result = await ctx.request({ csv: `asset_name\n${rows}` });
  assert.equal(result.status, 413);
  assert.match(result.body.error, /เกิน/);
  assert.equal(ctx.writes.length, 0);
});

test("SEC-11: ไฟล์ว่างถูกปฏิเสธพร้อมข้อความที่เข้าใจได้", async () => {
  const ctx = setup();
  const result = await ctx.request({ csv: "" });
  assert.equal(result.status, 400);
  assert.match(result.body.error, /ไฟล์ว่าง/);
});

test("import writes the status history in the same repository call as the asset", async () => {
  const ctx = setup();
  await ctx.request({ csv: "id,asset_name\n,New printer\n7,Existing printer" });
  assert.equal(ctx.options.length, 2);
  for (const option of ctx.options) assert.equal(option.history.note, "นำเข้าข้อมูลจาก CSV");
});

test("a soft-deleted asset cannot be updated by id and its registration number is reported clearly", async () => {
  const deleted = setup({ existingDeleted: true });
  const byId = await deleted.request({ csv: "id,asset_name\n7,Existing printer" });
  assert.equal(byId.body.updated, 0);
  assert.match(byId.body.errors[0].message, /ไม่พบครุภัณฑ์/);

  const reused = setup({ deletedRegistration: true });
  const byNumber = await reused.request({ csv: "asset_name,asset_registration_no\nPrinter,REG-1" });
  assert.equal(byNumber.body.created, 0);
  assert.match(byNumber.body.errors[0].message, /ทรัพย์สินที่ถูกลบไปแล้ว/);
});

test("ประเภทการนำเข้าข้อมูลเงินจำเป็นทุกแถว แยกจากแหล่งเงิน", async () => {
  const ctx = setup({ existingAsset: { money_interface_type: null } });
  const { body } = await ctx.request({ moneyType: null, csv: "id,asset_name,funding_source,money_interface_type\n,ไม่ระบุ,Maintenance,\n,ระบุแล้ว,Maintenance,Non-Interface\n7,รายการเดิมยังว่าง,," });
  assert.equal(body.created, 1);
  assert.equal(body.skipped, 2);
  assert.deepEqual([...body.errors.map((error) => error.row)], [2, 4]);
  for (const error of body.errors) assert.match(error.message, /ประเภทการนำเข้าข้อมูลเงิน/);
  const created = ctx.writes.find(([kind]) => kind === "create")[1];
  assert.equal(created.moneyInterfaceType, "NonInterface");
  assert.equal(created.fundingSource, "Maintenance");
  const filled = await ctx.request({ moneyType: null, csv: "id,asset_name,money_interface_type\n7,รายการเดิมเลือกแล้ว,interface" });
  assert.equal(filled.body.updated, 1);
});

test("ไฟล์ต้นแบบหัวคอลัมน์ภาษาไทยนำเข้าได้", async () => {
  const ctx = setup();
  const { body } = await ctx.request({ moneyType: null, csv: "ชื่อครุภัณฑ์ *,ประเภทครุภัณฑ์,เลขครุภัณฑ์,ประเภทการนำเข้าข้อมูลเงิน *,แหล่งเงิน\nโต๊ะ,Office,REG-9,Non-Interface,เงินบำรุง" });
  assert.equal(body.created, 1);
  assert.equal(body.unknownColumns.length, 0);
  const created = ctx.writes.find(([kind]) => kind === "create")[1];
  assert.equal(created.assetName, "โต๊ะ");
  assert.equal(created.assetClass, "Office");
  assert.equal(created.assetRegistrationNo, "REG-9");
  assert.equal(created.fundingSource, "Maintenance");
});

test("ขั้นตรวจสอบไฟล์แจ้งข้อมูลจำเป็นที่ขาดและข้อมูลซ้ำ โดยไม่บันทึกอะไร", async () => {
  const ctx = setup();
  const { status, body } = await ctx.request({ mode: "check", moneyType: null, csv: "ชื่อครุภัณฑ์ *,เลขครุภัณฑ์,ประเภทการนำเข้าข้อมูลเงิน *\nโต๊ะ,REG-1,Interface\nเก้าอี้,REG-1,Interface\n,REG-3,\nตู้,REG-4,Interface" });
  assert.equal(status, 200);
  assert.equal(body.mode, "check");
  assert.equal(body.total, 4);
  assert.equal(body.ready, 1);
  assert.equal(body.problems, 3);
  assert.deepEqual([...body.issues.map((issue) => issue.row)], [2, 3, 4]);
  assert.match(body.issues[0].duplicates[0], /เลขครุภัณฑ์ REG-1 ซ้ำกับแถว 3/);
  assert.deepEqual([...body.issues[2].missing], ["ชื่อครุภัณฑ์", "ประเภทการนำเข้าข้อมูลเงิน"]);
  assert.equal(ctx.writes.length, 0, "ขั้นตรวจต้องไม่เขียนข้อมูลหรือสร้างทะเบียนสำรวจ");
  assert.equal(ctx.alerts.length, 0);
  // นำเข้าจริงก็ตรวจซ้ำทุกครั้ง แถวที่มีปัญหาถูกข้าม
  const real = await ctx.request({ moneyType: null, csv: "ชื่อครุภัณฑ์ *,เลขครุภัณฑ์,ประเภทการนำเข้าข้อมูลเงิน *\nโต๊ะ,REG-1,Interface\nเก้าอี้,REG-1,Interface\nตู้,REG-4,Interface" });
  assert.equal(real.body.created, 1);
  assert.equal(real.body.skipped, 2);
});

test("คำขอนำเข้าจากเว็บอื่น (CSRF) ถูกปฏิเสธก่อนอ่านไฟล์หรือบันทึก", async () => {
  const { request, writes } = setup();
  for (const site of ["cross-site", "same-site"]) {
    const response = await request({ headers: { "sec-fetch-site": site } });
    assert.equal(response.status, 403);
  }
  assert.equal(writes.length, 0);
  assert.equal((await request({ headers: { "sec-fetch-site": "same-origin" } })).status, 200);
});
