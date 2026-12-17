/**
 * รายการตรวจการตั้งค่าเซิร์ฟเวอร์ด้านความปลอดภัย (หน้า ความปลอดภัยระบบ)
 * แสดงเฉพาะสถานะ ok / warn / info พร้อมคำอธิบาย ห้ามใส่ค่าของตัวแปรใด ๆ ลงในผลลัพธ์
 */
type Env = Record<string, string | undefined>;
export type SecurityCheck = { key: string; label: string; status: "ok" | "warn" | "info"; detail: string };

const has = (env: Env, key: string) => Boolean(env[key]?.trim());
const on = (env: Env, key: string) => ["1", "true", "on", "yes"].includes((env[key] ?? "").trim().toLowerCase());
const PLACEHOLDER = /change[-_ ]?me|example|placeholder|secret123|password|xxxxx/i;

function strongSecret(value: string | undefined) {
  const text = value?.trim() ?? "";
  if (text.length < 32) return "สั้นกว่า 32 ตัวอักษร";
  if (PLACEHOLDER.test(text)) return "เป็นค่าตัวอย่าง";
  if (new Set(text).size < 8) return "ตัวอักษรซ้ำกันมากเกินไป";
  return null;
}

export function serverSecurityChecks(env: Env = process.env): SecurityCheck[] {
  const production = env.NODE_ENV === "production";
  const checks: SecurityCheck[] = [];
  const add = (key: string, label: string, ok: boolean, okDetail: string, warnDetail: string, warnStatus: "warn" | "info" = "warn") =>
    checks.push({ key, label, status: ok ? "ok" : warnStatus, detail: ok ? okDetail : warnDetail });

  add("production", "โหมด production", production, "เปิด HSTS และ cookie แบบ Secure", "ไม่ได้รันโหมด production (NODE_ENV)");
  const authSecret = strongSecret(env.AUTH_SECRET);
  add("auth-secret", "AUTH_SECRET (ลงชื่อ session)", !authSecret, "ตั้งค่าแล้ว ความยาวเพียงพอ", `AUTH_SECRET ${authSecret ?? ""} ควรสุ่มใหม่ด้วย openssl rand -hex 32`);
  // THAID_CID_HASH_KEY ไม่บังคับ (ไม่ตั้ง = ใช้ THAID_CID_ENCRYPTION_KEY) แต่ถ้าตั้งต้องแข็งแรง
  const cidKeys = ["THAID_CID_ENCRYPTION_KEY", ...(has(env, "THAID_CID_HASH_KEY") ? ["THAID_CID_HASH_KEY"] : [])].filter((key) => strongSecret(env[key]));
  add("cid-keys", "คีย์เข้ารหัสเลขบัตรประชาชน", cidKeys.length === 0, "ตั้งค่าแล้ว", `ยังไม่ได้ตั้งหรือสั้นเกินไป: ${cidKeys.join(", ")}`);
  const cookieDisabled = (env.AUTH_COOKIE_SECURE ?? "").trim().toLowerCase() === "false";
  add("cookie-secure", "Cookie แบบ Secure", !production || !cookieDisabled, "ส่ง cookie เฉพาะ HTTPS", "AUTH_COOKIE_SECURE=false บน production — cookie ส่งผ่าน HTTP ได้");
  add("password-force", "บังคับเปิดรหัสผ่าน (ฉุกเฉิน)", !on(env, "AUTH_PASSWORD_LOGIN_FORCE"), "ไม่ได้บังคับ ใช้ค่าจากหน้าตั้งค่า", "AUTH_PASSWORD_LOGIN_FORCE เปิดอยู่ ทุกคนใช้รหัสผ่านได้ ควรปิดเมื่อพ้นเหตุฉุกเฉิน");
  add("test-accounts", "บัญชีทดสอบบนหน้า login", !on(env, "SHOW_TEST_ACCOUNTS"), "ไม่แสดง", "SHOW_TEST_ACCOUNTS เปิดอยู่");
  const cron = env.CRON_SECRET?.trim() ?? "";
  add("cron-secret", "CRON_SECRET", cron.length >= 24 && !PLACEHOLDER.test(cron), "ตั้งค่าแล้ว", "ยังไม่ได้ตั้งหรือสั้นเกินไป (อย่างน้อย 24 ตัวอักษร)");
  const hops = Number(env.TRUSTED_PROXY_COUNT);
  add("proxy", "จำนวนชั้น proxy (TRUSTED_PROXY_COUNT)", Number.isInteger(hops) && hops >= 1 && hops <= 5, "ตั้งค่าแล้ว ใช้หา IP จริงของผู้ใช้", "ยังไม่ได้ตั้ง IP ที่บันทึกและการล็อกตาม IP อาจเป็น IP ของ proxy");
  const redirect = env.PROVIDER_ID_REDIRECT_URI?.trim() ?? "";
  if (on(env, "PROVIDER_ID_ENABLED")) {
    add("provider-redirect", "Redirect URI ของ Provider ID", redirect.startsWith("https://"), "กำหนดเป็น https ตายตัว", "ยังไม่ได้ตั้ง PROVIDER_ID_REDIRECT_URI แบบ https");
    add("provider-binding", "PROVIDER_ID_BINDING_KEY", !strongSecret(env.PROVIDER_ID_BINDING_KEY) && env.PROVIDER_ID_BINDING_KEY !== env.AUTH_SECRET, "ตั้งค่าแล้ว แยกจาก AUTH_SECRET", "ยังไม่ได้ตั้ง สั้นเกินไป หรือซ้ำกับ AUTH_SECRET");
  } else {
    checks.push({ key: "provider-redirect", label: "Provider ID", status: "info", detail: "ยังไม่เปิด (PROVIDER_ID_ENABLED)" });
  }
  add("telegram", "แจ้งเตือน Telegram", has(env, "TELEGRAM_BOT_TOKEN") && has(env, "TELEGRAM_CHAT_ID"), "ตั้งค่าแล้ว", "ยังไม่ได้ตั้ง จะไม่มีแจ้งเตือนเหตุการณ์ความปลอดภัย", "info");
  return checks;
}
