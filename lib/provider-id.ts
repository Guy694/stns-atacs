// เข้าสู่ระบบด้วย Provider ID ผ่าน OAuth ของ Health ID (กระทรวงสาธารณสุข)
// Health ID /oauth/redirect → code → /api/v1/token → Provider ID /api/v1/services/token → /api/v1/services/profile
// ทุกขั้นหลัง redirect ทำฝั่งเซิร์ฟเวอร์ ไม่เก็บ token, เลขบัตร หรือ hash_cid
import crypto from "node:crypto";

import { APP_BASE_PATH } from "@/lib/base-path";

export const PROVIDER_ID_CALLBACK_PATH = "/api/auth/provider-id/callback/";
export const PROVIDER_ID_STATE_COOKIE = "atacs_providerid_state";
export const PROVIDER_ID_NEXT_COOKIE = "atacs_providerid_next";

type Env = Record<string, string | undefined>;

export type ProviderIdConfig = {
  enabled: boolean;
  reason: string | null;
  environment: "prd" | "uat";
  healthOrigin: string;
  providerOrigin: string;
  healthClientId: string;
  healthSecret: string;
  providerClientId: string;
  providerSecret: string;
  bindingKey: string;
  redirectUri: string;
};

const value = (env: Env, key: string) => env[key]?.trim() ?? "";

export function providerIdConfig(env: Env = process.env, origin = "", base = APP_BASE_PATH): ProviderIdConfig {
  const mode = value(env, "PROVIDER_ID_ENV").toLowerCase() || "prd";
  const environment = mode === "uat" ? "uat" : "prd";
  const prefix = environment === "uat" ? "uat-" : "";
  const config: ProviderIdConfig = {
    enabled: false,
    reason: null,
    environment,
    healthOrigin: value(env, "HEALTH_ID_URL").replace(/\/+$/, "") || `https://${prefix}moph.id.th`,
    providerOrigin: value(env, "PROVIDER_ID_URL").replace(/\/+$/, "") || `https://${prefix}provider.id.th`,
    healthClientId: value(env, "HEALTH_ID_CLIENT_ID"),
    healthSecret: value(env, "HEALTH_ID_CLIENT_SECRET"),
    providerClientId: value(env, "PROVIDER_ID_CLIENT_ID"),
    providerSecret: value(env, "PROVIDER_ID_SECRET_KEY"),
    bindingKey: value(env, "PROVIDER_ID_BINDING_KEY"),
    redirectUri: value(env, "PROVIDER_ID_REDIRECT_URI") || `${origin}${base}${PROVIDER_ID_CALLBACK_PATH}`,
  };
  const disabled = (reason: string) => ({ ...config, reason });
  if (!["1", "true", "on"].includes(value(env, "PROVIDER_ID_ENABLED").toLowerCase())) return disabled("ยังไม่เปิดใช้การเข้าสู่ระบบด้วย Provider ID");
  if (mode !== "prd" && mode !== "uat") return disabled("PROVIDER_ID_ENV ต้องเป็น prd หรือ uat");
  if (!config.healthClientId || !config.healthSecret || !config.providerClientId || !config.providerSecret) return disabled("ยังตั้งค่า Health ID / Provider ID ไม่ครบ");
  if (config.bindingKey.length < 32 || config.bindingKey === value(env, "AUTH_SECRET")) return disabled("PROVIDER_ID_BINDING_KEY ต้องยาวอย่างน้อย 32 ตัวและแยกจาก AUTH_SECRET");
  if (!value(env, "AUTH_SECRET")) return disabled("ยังไม่ได้ตั้งค่า AUTH_SECRET");
  return { ...config, enabled: true };
}

export function providerAuthorizeUrl(config: ProviderIdConfig, state: string) {
  const url = new URL("/oauth/redirect", config.healthOrigin);
  url.search = new URLSearchParams({ client_id: config.healthClientId, redirect_uri: config.redirectUri, response_type: "code", state }).toString();
  return url.toString();
}

/** ตัวระบุที่เก็บในฐานข้อมูล แยกตาม UAT/PRD เพื่อไม่ให้บัญชีทดสอบเข้าระบบจริงได้ */
export function hashProviderSubject(bindingKey: string, environment: string, accountId: string) {
  return crypto.createHmac("sha256", bindingKey).update(`provider-id:${environment}:${accountId}`).digest("hex");
}

export type ProviderIdErrorCode = "redirect_mismatch" | "health_token" | "no_provider" | "provider_token" | "profile" | "network";

const MESSAGES: Record<ProviderIdErrorCode, string> = {
  redirect_mismatch: "Redirect URI ไม่ตรงกับที่ลงทะเบียนกับ Health ID กรุณาแจ้งผู้ดูแลระบบ",
  health_token: "ยืนยันตัวตนกับ Health ID ไม่สำเร็จ กรุณาลองใหม่",
  no_provider: "บัญชี Health ID นี้ยังไม่มี Provider ID (สำหรับบุคลากรสาธารณสุขที่ลงทะเบียนแล้ว)",
  provider_token: "ขอสิทธิ์จาก Provider ID ไม่สำเร็จ กรุณาลองใหม่",
  profile: "อ่านข้อมูลจาก Provider ID ไม่สำเร็จ กรุณาลองใหม่",
  network: "เชื่อมต่อ Health ID / Provider ID ไม่ได้ กรุณาลองใหม่",
};

export class ProviderIdError extends Error {
  code: ProviderIdErrorCode;
  constructor(code: ProviderIdErrorCode) {
    super(MESSAGES[code]);
    this.code = code;
  }
}

type Json = Record<string, unknown> & { data?: Record<string, unknown> };

async function call(request: typeof fetch, url: URL, init: RequestInit) {
  try {
    const response = await request(url, { ...init, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15000) });
    const json = (await response.json().catch(() => null)) as Json | null;
    return { status: response.status, ok: response.ok, json };
  } catch {
    throw new ProviderIdError("network");
  }
}

const text = (input: unknown, max: number) => (typeof input === "string" ? input.replace(/\s+/g, " ").trim().slice(0, max) : "");

export async function exchangeProviderIdentity(config: ProviderIdConfig, code: string, request: typeof fetch = fetch) {
  const health = await call(request, new URL("/api/v1/token", config.healthOrigin), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: config.redirectUri, client_id: config.healthClientId, client_secret: config.healthSecret }).toString(),
  });
  const healthToken = text(health.json?.data?.access_token, 16384);
  if (!health.ok || !healthToken) {
    throw new ProviderIdError(/redirect/i.test(String(health.json?.message ?? "")) ? "redirect_mismatch" : "health_token");
  }

  const token = await call(request, new URL("/api/v1/services/token", config.providerOrigin), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: config.providerClientId, secret_key: config.providerSecret, token_by: "Health ID", token: healthToken }),
  });
  const providerToken = text(token.json?.data?.access_token, 16384);
  if (token.status === 400 || token.status === 404) throw new ProviderIdError("no_provider");
  if (!token.ok || !providerToken) throw new ProviderIdError("provider_token");
  const accountId = text(token.json?.data?.account_id, 200);

  const profile = await call(request, new URL("/api/v1/services/profile?position_type=1", config.providerOrigin), {
    method: "GET",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${providerToken}`, "client-id": config.providerClientId, "secret-key": config.providerSecret },
  });
  if (profile.status === 404) throw new ProviderIdError("no_provider");
  const data = profile.json?.data;
  const profileAccount = text(data?.account_id, 200);
  if (!profile.ok || !data || !profileAccount || (accountId && accountId !== profileAccount) || !text(data.provider_id, 200)) {
    throw new ProviderIdError("profile");
  }
  const parts = text(data.name_th, 200).split(" ");
  return {
    accountId: profileAccount,
    firstName: text(data.firstname_th, 100) || parts[parts.length > 2 ? 1 : 0] || "",
    lastName: text(data.lastname_th, 100) || parts.slice(parts.length > 2 ? 2 : 1).join(" "),
    email: text(data.email, 255).toLowerCase() || null,
  };
}
