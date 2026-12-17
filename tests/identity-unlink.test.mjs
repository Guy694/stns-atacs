import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { canUnlinkProviderId } = loadTs("lib/password-login-policy.ts");

test("ยกเลิกการผูก Provider ID ได้เมื่อยังเข้าระบบด้วยวิธีอื่นได้ (กันล็อกตัวเองออก)", () => {
  const base = { passwordMode: "all", role: "officer", hasPassword: true, otherExternalLogin: false };
  assert.equal(canUnlinkProviderId(base), null);
  assert.equal(canUnlinkProviderId({ ...base, hasPassword: false, otherExternalLogin: true }), null);
  assert.match(canUnlinkProviderId({ ...base, hasPassword: false }), /ไม่มีวิธีเข้าสู่ระบบอื่น/);
  // โหมดรหัสผ่านเฉพาะผู้ดูแล: เจ้าหน้าที่ที่มีรหัสผ่านก็ใช้รหัสผ่านไม่ได้
  assert.match(canUnlinkProviderId({ ...base, passwordMode: "admin-only" }), /ไม่มีวิธีเข้าสู่ระบบอื่น/);
  assert.equal(canUnlinkProviderId({ ...base, passwordMode: "admin-only", role: "admin" }), null);
  assert.match(canUnlinkProviderId({ ...base, passwordMode: "off", role: "admin" }), /ไม่มีวิธีเข้าสู่ระบบอื่น/);
});
