import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { maskThaiCid, pickNavUser } = loadTs("lib/privacy.ts");

test("S5: เลขบัตรแสดงเฉพาะ 3 หลักท้าย ไม่ส่งเลขเต็มไปเบราว์เซอร์", () => {
  assert.equal(maskThaiCid("1234567890123"), "x-xxxx-xxxxx-12-3");
  assert.equal(maskThaiCid(" 1-2345-67890-12-3 "), "x-xxxx-xxxxx-12-3");
  assert.equal(maskThaiCid(null), null);
  assert.equal(maskThaiCid(""), null);
  assert.equal(maskThaiCid("12"), "x-xxxx-xxxxx-xx-x", "ข้อมูลผิดรูปแบบไม่เผยค่า");
});

test("S3: ข้อมูลผู้ใช้ที่ส่งให้เมนู (client) มีเฉพาะช่องที่ใช้ ไม่มีเลขบัตร/อีเมล", () => {
  const nav = pickNavUser({ id: 7, fullName: "ก ข", role: "officer", facilityId: 3, managedAssetFacilityIds: [3, 4], thaiCid: "1234567890123", email: "a@b.c", username: "u", position: "p" }, "รพ.สต.");
  assert.deepEqual(JSON.parse(JSON.stringify(nav)), { fullName: "ก ข", role: "officer", facilityId: 3, facilityTypecode: "รพ.สต.", managedAssetFacilityIds: [3, 4] });
});
