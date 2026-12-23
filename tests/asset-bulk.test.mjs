import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const bulk = loadTs("lib/asset-bulk.ts", {}, { URLSearchParams });

const fd = (entries) => {
  const map = new Map();
  for (const [key, value] of entries) map.set(key, [...(map.get(key) ?? []), value]);
  return { getAll: (key) => map.get(key) ?? [], get: (key) => map.get(key)?.[0] ?? null };
};

test("E1: รับเฉพาะช่องที่เลือกเปลี่ยน ค่าต้องอยู่ในรายการที่อนุญาต", () => {
  const ok = bulk.parseBulkAssetPatch(fd([["assetIds", "3"], ["assetIds", "5"], ["assetIds", "3"], ["moneyInterfaceType", "NonInterface"], ["fundingSource", ""]]));
  assert.equal(ok.error, undefined);
  assert.deepEqual([...ok.ids], [3, 5], "ไม่ซ้ำ");
  assert.deepEqual({ ...ok.patch }, { money_interface_type: "NonInterface" });
  assert.deepEqual([...ok.labels], ["ประเภทการนำเข้าข้อมูลเงิน = Non-Interface"]);

  const all = bulk.parseBulkAssetPatch(fd([["assetIds", "1"], ["moneyInterfaceType", "Interface"], ["fundingSource", "Budget"], ["acquisitionMethod", "EBidding"]]));
  assert.deepEqual({ ...all.patch }, { money_interface_type: "Interface", funding_source: "Budget", acquisition_method: "EBidding" });
});

test("E1: ปฏิเสธเมื่อไม่ได้เลือกรายการ ไม่ได้เลือกค่า ค่าแปลก หรือเลือกเกินกำหนด", () => {
  assert.match(bulk.parseBulkAssetPatch(fd([["moneyInterfaceType", "Interface"]])).error, /เลือกครุภัณฑ์/);
  assert.match(bulk.parseBulkAssetPatch(fd([["assetIds", "1"]])).error, /เลือกข้อมูลที่จะเปลี่ยน/);
  assert.match(bulk.parseBulkAssetPatch(fd([["assetIds", "1"], ["moneyInterfaceType", "Cash"]])).error, /ไม่ถูกต้อง/);
  assert.match(bulk.parseBulkAssetPatch(fd([["assetIds", "abc"], ["moneyInterfaceType", "Interface"]])).error, /ไม่ถูกต้อง/);
  const many = Array.from({ length: bulk.BULK_ASSET_LIMIT + 1 }, (_, i) => ["assetIds", String(i + 1)]);
  assert.match(bulk.parseBulkAssetPatch(fd([...many, ["moneyInterfaceType", "Interface"]])).error, /ไม่เกิน/);
});

test("E2: ลิงก์ไฟล์เติมข้อมูลที่ขาด ส่งขอบเขตหน่วยงาน/อำเภอไปด้วย", () => {
  assert.equal(bulk.missingFillHref("moneyType", {}), "/api/export/assets/?missing=moneyType");
  assert.equal(bulk.missingFillHref("price", { facilityId: 12, district: "ละงู" }), "/api/export/assets/?missing=price&facilityId=12&district=%E0%B8%A5%E0%B8%B0%E0%B8%87%E0%B8%B9");
});
