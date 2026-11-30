import assert from "node:assert/strict";
import test from "node:test";
import * as XLSX from "xlsx";
import { loadTs } from "./helpers/load-ts.mjs";

const { normalizeImportRows } = loadTs("lib/asset-import-columns.ts");

test("export and template carry every specific column and only current class details", async () => {
  const assets = [{ id: 1, facilityId: 10, assetName: "Car", assetClass: "Vehicle", extensions: { Vehicle: { subtypeId: 8, details: { license_plate: 'กข,123"4', odometer_km: "10" } }, Office: { details: { material: "hidden old class" } } } }];
  const { GET } = loadTs("app/api/export/assets/route.ts", {
    "next/server": { NextResponse: Response },
    "@/lib/auth": { getCurrentUser: async () => ({ role: "admin" }) },
    "@/lib/assets": { listAssets: async () => assets },
    "@/lib/facility-scope": { resolveFacilityFilter: () => 10, resolveRequestedAssetFacility: () => ({ ok: true, facilityId: 10 }) },
    "@/lib/permissions": { canSeeSensitiveAssetNetwork: () => true },
    "@/lib/role-permissions": { hasPermission: async () => true },
    "@/lib/security": { readRequestIp: () => "test", recordSecurityEvent: async () => {} },
  });
  for (const query of ["", "?template=csv"]) {
    const response = await GET({ nextUrl: new URL(`http://localhost/api/export/assets${query}`) });
    const book = XLSX.read(await response.text(), { type: "string", raw: true });
    const [thaiRow] = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { defval: "" });
    // หัวคอลัมน์ในไฟล์เป็นภาษาไทย แปลงกลับเป็นรหัสด้วยตัวอ่านเดียวกับที่ใช้ตอนนำเข้า
    assert.ok(Object.hasOwn(thaiRow, "ทะเบียนรถ"));
    assert.ok(Object.hasOwn(thaiRow, "ชื่อครุภัณฑ์ *"));
    const [row] = normalizeImportRows([thaiRow]).rows;
    assert.ok(Object.hasOwn(row, "license_plate"));
    assert.ok(Object.hasOwn(row, "subtype_id"));
    assert.equal(row.material, "");
    if (!query) { assert.equal(row.license_plate, 'กข,123"4'); assert.equal(String(row.subtype_id), "8"); }
  }
});

test("export honours a requested facility inside the scope and refuses one outside it", async () => {
  const requests = [];
  const { GET } = loadTs("app/api/export/assets/route.ts", {
    "next/server": { NextResponse: Response },
    "@/lib/auth": { getCurrentUser: async () => ({ role: "officer", facilityId: 10, managedAssetFacilityIds: [20] }) },
    "@/lib/assets": { listAssets: async (filter) => { requests.push(filter.facilityId); return []; } },
    "@/lib/permissions": { canSeeSensitiveAssetNetwork: () => true },
    "@/lib/role-permissions": { hasPermission: async () => true },
    "@/lib/security": { readRequestIp: () => "test", recordSecurityEvent: async () => {} },
  });
  assert.equal((await GET({ nextUrl: new URL("http://localhost/api/export/assets?facilityId=20") })).status, 200);
  assert.deepEqual(requests, [20]);
  assert.equal((await GET({ nextUrl: new URL("http://localhost/api/export/assets?facilityId=99") })).status, 403);
  assert.deepEqual(requests, [20]);
});
