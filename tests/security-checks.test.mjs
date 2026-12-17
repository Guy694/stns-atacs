import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { serverSecurityChecks } = loadTs("lib/security-checks.ts", {}, { URL });

const secret = "9f2c4e7a1b8d3f6e0a5c9b2d7e4f1a8c3b6d9e2f5a8c1b4d";
const prod = {
  NODE_ENV: "production",
  AUTH_SECRET: secret,
  THAID_CID_HASH_KEY: "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90",
  THAID_CID_ENCRYPTION_KEY: "0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f0",
  CRON_SECRET: "q7Lm2Vx9Rt4Kp8Zc3Nw6Bh1Js5",
  TRUSTED_PROXY_COUNT: "1",
  TELEGRAM_BOT_TOKEN: "123:abc",
  TELEGRAM_CHAT_ID: "-100",
  PROVIDER_ID_REDIRECT_URI: "https://stn.moph.go.th/stns-atacs/api/auth/provider-id/callback/",
};

test("ตั้งค่าครบ: ผ่านทุกข้อสำคัญ", () => {
  const checks = serverSecurityChecks(prod);
  const byKey = Object.fromEntries(checks.map((check) => [check.key, check.status]));
  for (const key of ["production", "auth-secret", "cookie-secure", "cron-secret", "proxy", "password-force"]) assert.equal(byKey[key], "ok", key);
});

test("แจ้งเตือนค่าที่อ่อนหรือเสี่ยง", () => {
  const byKey = (env) => Object.fromEntries(serverSecurityChecks(env).map((check) => [check.key, check.status]));
  assert.equal(byKey({ ...prod, AUTH_SECRET: "short" })["auth-secret"], "warn");
  assert.equal(byKey({ ...prod, AUTH_SECRET: "change-me-please-change-me-please-xx" })["auth-secret"], "warn");
  assert.equal(byKey({ ...prod, AUTH_COOKIE_SECURE: "false" })["cookie-secure"], "warn");
  assert.equal(byKey({ ...prod, AUTH_PASSWORD_LOGIN_FORCE: "on" })["password-force"], "warn");
  assert.equal(byKey({ ...prod, CRON_SECRET: "" })["cron-secret"], "warn");
  assert.equal(byKey({ ...prod, TRUSTED_PROXY_COUNT: "" }).proxy, "warn");
  assert.equal(byKey({ ...prod, NODE_ENV: "development" }).production, "warn");
  assert.equal(byKey({ ...prod, SHOW_TEST_ACCOUNTS: "1" })["test-accounts"], "warn");
  assert.equal(byKey({ ...prod, THAID_CID_HASH_KEY: "" })["cid-keys"], "ok", "HASH_KEY ไม่บังคับ");
  assert.equal(byKey({ ...prod, THAID_CID_ENCRYPTION_KEY: "" })["cid-keys"], "warn");
});

test("ผลตรวจไม่เปิดเผยค่าลับ", () => {
  const text = JSON.stringify(serverSecurityChecks({ ...prod, AUTH_SECRET: "short-secret-value" }));
  for (const value of [secret, "short-secret-value", prod.CRON_SECRET, prod.TELEGRAM_BOT_TOKEN, prod.THAID_CID_HASH_KEY]) {
    assert.ok(!text.includes(value), `พบค่าลับในผลตรวจ: ${value.slice(0, 8)}…`);
  }
});
