import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./helpers/load-ts.mjs";

const { providerIdConfig, providerAuthorizeUrl, exchangeProviderIdentity, hashProviderSubject, ProviderIdError, providerStateCookieValue, providerStateMatches, readProviderCallback, providerLoginAvailable, PROVIDER_ID_MAX_CODE_LENGTH } = loadTs("lib/provider-id.ts", {}, { AbortSignal, URLSearchParams, Response });
const { providerIdLinkForLogin } = loadTs("lib/provider-id-link.ts");

const KEY = "b".repeat(64);
const env = {
  PROVIDER_ID_ENABLED: "1",
  PROVIDER_ID_ENV: "prd",
  HEALTH_ID_CLIENT_ID: "health-client",
  HEALTH_ID_CLIENT_SECRET: "health-secret",
  PROVIDER_ID_CLIENT_ID: "provider-client",
  PROVIDER_ID_SECRET_KEY: "provider-secret",
  PROVIDER_ID_BINDING_KEY: KEY,
  AUTH_SECRET: "a".repeat(64),
};
const origin = "https://stn.moph.go.th";

test("ปิดไว้จนกว่าจะเปิดสวิตช์และมีค่าครบทุกชุด", () => {
  assert.equal(providerIdConfig({ ...env, PROVIDER_ID_ENABLED: "0" }, origin).enabled, false);
  assert.equal(providerIdConfig({ ...env, PROVIDER_ID_SECRET_KEY: "" }, origin).enabled, false);
  assert.equal(providerIdConfig({ ...env, PROVIDER_ID_BINDING_KEY: "short" }, origin).enabled, false);
  assert.equal(providerIdConfig({ ...env, PROVIDER_ID_BINDING_KEY: env.AUTH_SECRET }, origin).enabled, false);
  assert.equal(providerIdConfig({ ...env, PROVIDER_ID_ENV: "dev" }, origin).enabled, false);
});

test("PRD ใช้โดเมนจริง และ callback อยู่ใต้ basePath พร้อม / ท้าย", () => {
  const config = providerIdConfig(env, origin, "/stns-atacs");
  assert.equal(config.enabled, true);
  assert.equal(config.healthOrigin, "https://moph.id.th");
  assert.equal(config.providerOrigin, "https://provider.id.th");
  assert.equal(config.redirectUri, "https://stn.moph.go.th/stns-atacs/api/auth/provider-id/callback/");
  const uat = providerIdConfig({ ...env, PROVIDER_ID_ENV: "uat" }, origin, "/stns-atacs");
  assert.equal(uat.healthOrigin, "https://uat-moph.id.th");
  assert.equal(providerIdConfig({ ...env, PROVIDER_ID_REDIRECT_URI: "https://x.test/cb/" }, origin).redirectUri, "https://x.test/cb/");
  // สำหรับทดสอบกับเซิร์ฟเวอร์จำลองเท่านั้น
  const mock = providerIdConfig({ ...env, HEALTH_ID_URL: "http://127.0.0.1:3199/", PROVIDER_ID_URL: "http://127.0.0.1:3199" }, origin);
  assert.equal(mock.healthOrigin, "http://127.0.0.1:3199");
  assert.equal(mock.providerOrigin, "http://127.0.0.1:3199");
  const url = new URL(providerAuthorizeUrl(config, "st-1"));
  assert.equal(`${url.origin}${url.pathname}`, "https://moph.id.th/oauth/redirect");
  assert.equal(url.searchParams.get("client_id"), "health-client");
  assert.equal(url.searchParams.get("redirect_uri"), config.redirectUri);
  assert.equal(url.searchParams.get("state"), "st-1");
  assert.equal(url.searchParams.get("response_type"), "code");
});

test("ตัวระบุที่เก็บคงที่ แยกตามสภาพแวดล้อม และไม่เก็บ account_id ดิบ", () => {
  const prd = hashProviderSubject(KEY, "prd", "acc-1");
  assert.match(prd, /^[0-9a-f]{64}$/);
  assert.equal(prd, hashProviderSubject(KEY, "prd", "acc-1"));
  assert.notEqual(prd, hashProviderSubject(KEY, "uat", "acc-1"));
  assert.notEqual(prd, hashProviderSubject(KEY, "prd", "acc-2"));
  assert.ok(!prd.includes("acc-1"));
});

function fakeFetch(routes) {
  const calls = [];
  const fn = async (input, init = {}) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    const route = routes[url.pathname];
    if (!route) throw new Error(`unexpected ${url}`);
    const [status, body] = typeof route === "function" ? route(url, init) : route;
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  fn.calls = calls;
  return fn;
}

const okRoutes = {
  "/api/v1/token": [200, { status: "success", data: { access_token: "health-token" } }],
  "/api/v1/services/token": [200, { status: 200, data: { access_token: "provider-token", account_id: "acc-1" } }],
  "/api/v1/services/profile": [200, { status: 200, data: { account_id: "acc-1", provider_id: "P123", firstname_th: " สมชาย ", lastname_th: "ใจดี", name_th: "นายสมชาย ใจดี", email: "a@moph.go.th", hash_cid: "x" } }],
};

test("แลก code ครบสามขั้นและคืนเฉพาะข้อมูลที่ใช้", async () => {
  const config = providerIdConfig(env, origin, "/stns-atacs");
  const request = fakeFetch(okRoutes);
  const identity = await exchangeProviderIdentity(config, "code-1", request);
  assert.deepEqual({ ...identity }, { accountId: "acc-1", firstName: "สมชาย", lastName: "ใจดี", email: "a@moph.go.th" });
  const [health, token, profile] = request.calls;
  assert.equal(health.url.origin, "https://moph.id.th");
  assert.equal(new URLSearchParams(health.init.body).get("redirect_uri"), config.redirectUri);
  assert.equal(JSON.parse(token.init.body).token, "health-token");
  assert.equal(JSON.parse(token.init.body).token_by, "Health ID");
  assert.equal(profile.init.headers.Authorization, "Bearer provider-token");
});

test("แยกข้อความ: redirect ไม่ตรง ไม่มี Provider ID และ account_id ไม่ตรงกัน", async () => {
  const config = providerIdConfig(env, origin);
  await assert.rejects(exchangeProviderIdentity(config, "c", fakeFetch({ ...okRoutes, "/api/v1/token": [400, { message: "Invalid redirect uri" }] })), (e) => e.code === "redirect_mismatch");
  await assert.rejects(exchangeProviderIdentity(config, "c", fakeFetch({ ...okRoutes, "/api/v1/services/token": [400, { message: "Provider ID not found" }] })), (e) => e.code === "no_provider");
  await assert.rejects(exchangeProviderIdentity(config, "c", fakeFetch({ ...okRoutes, "/api/v1/services/profile": [200, { status: 200, data: { ...okRoutes["/api/v1/services/profile"][1].data, account_id: "other" } }] })), (e) => e.code === "profile");
  assert.equal(typeof ProviderIdError, "function");
});

const claim = { provider: "providerid", subjectHash: "h".repeat(64), firstName: "สมชาย", lastName: "ใจดี", displayName: "สมชาย ใจดี", issuedAt: 0 };

test("ผูกกับบัญชีเดิมได้เมื่อชื่อ-นามสกุลตรง หลังเข้าสู่ระบบด้วยวิธีเดิม", () => {
  assert.equal(providerIdLinkForLogin(claim, { first_name: "สมชาย", last_name: " ใจดี" }), "link");
  assert.equal(providerIdLinkForLogin(claim, { first_name: "สม ชาย", last_name: "ใจดี" }), "link");
});

test("ชื่อไม่ตรงไม่ผูก และ claim ของวิธีอื่นไม่เกี่ยว", () => {
  assert.equal(providerIdLinkForLogin(claim, { first_name: "สมหญิง", last_name: "ใจดี" }), "name_mismatch");
  assert.equal(providerIdLinkForLogin(claim, { first_name: "", last_name: "" }), "name_mismatch");
  assert.equal(providerIdLinkForLogin({ provider: "google", googleSub: "g", email: "a", issuedAt: 0 }, { first_name: "สมชาย", last_name: "ใจดี" }), null);
  assert.equal(providerIdLinkForLogin(null, { first_name: "สมชาย", last_name: "ใจดี" }), null);
});

test("redirect URI ต้องเป็น https และลงท้ายด้วย callback ของระบบ ห้ามได้มาจาก Host ที่เป็น http", () => {
  const http = providerIdConfig(env, "http://stn.moph.go.th", "/stns-atacs");
  assert.equal(http.enabled, false);
  assert.match(http.reason, /https/);
  assert.equal(providerIdConfig({ ...env, PROVIDER_ID_REDIRECT_URI: "https://stn.moph.go.th/stns-atacs/api/auth/provider-id/callback/" }, "http://stn.moph.go.th", "/stns-atacs").enabled, true);
  assert.equal(providerIdConfig({ ...env, PROVIDER_ID_REDIRECT_URI: "https://evil.test/steal" }, origin, "/stns-atacs").enabled, false);
  // UAT ทดสอบบนเครื่องพัฒนาได้
  assert.equal(providerIdConfig({ ...env, PROVIDER_ID_ENV: "uat" }, "http://127.0.0.1:3100", "/stns-atacs").enabled, true);
  assert.equal(providerIdConfig(env, "http://127.0.0.1:3100", "/stns-atacs").enabled, false, "PRD ต้อง https เสมอ");
  // หน้า login ตรวจเฉพาะว่าตั้งค่าครบ (ยังไม่รู้ origin) — route จะตรวจ redirect URI จริงอีกครั้ง
  assert.equal(providerIdConfig(env).enabled, true);
});

test("state ผูกกับสภาพแวดล้อม UAT/PRD และเทียบแบบตรงตัว", () => {
  const cookie = providerStateCookieValue("prd", "abc-123");
  assert.equal(providerStateMatches(cookie, "abc-123", "prd"), true);
  assert.equal(providerStateMatches(cookie, "abc-123", "uat"), false);
  assert.equal(providerStateMatches(cookie, "abc-124", "prd"), false);
  assert.equal(providerStateMatches(undefined, "abc-123", "prd"), false);
  assert.equal(providerStateMatches(cookie, "", "prd"), false);
});

test("อ่านผล callback: ผู้ใช้ยกเลิก, ไม่มี code, code ยาวผิดปกติ", () => {
  const read = (query) => readProviderCallback(new URLSearchParams(query));
  assert.equal(read("error=access_denied&state=x").kind, "denied");
  assert.equal(read("state=x").kind, "failed");
  assert.equal(read(`code=${"a".repeat(PROVIDER_ID_MAX_CODE_LENGTH + 1)}`).kind, "failed");
  const ok = read("code=%20abc%20&state=x");
  assert.equal(ok.kind, "ok");
  assert.equal(ok.code, "abc");
});

test("ปุ่ม Provider ID ใช้ได้เมื่อเซิร์ฟเวอร์ตั้งค่าครบและผู้ดูแลเปิดในหน้าตั้งค่า", () => {
  const ready = providerIdConfig(env, origin);
  assert.equal(providerLoginAvailable(ready, true).enabled, true);
  const off = providerLoginAvailable(ready, false);
  assert.equal(off.enabled, false);
  assert.match(off.reason, /ผู้ดูแลระบบปิด/);
  assert.equal(providerLoginAvailable(providerIdConfig({ ...env, PROVIDER_ID_ENABLED: "0" }, origin), true).enabled, false);
});
