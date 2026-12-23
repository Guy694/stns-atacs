"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";

import {
  clearPendingRegistrationClaim,
  createSession,
  createOfficerFromPassword,
  createUserFromGoogle,
  createUserFromProviderId,
  createUserFromThaiD,
  findUserByProviderIdHash,
  destroySession,
  findUserByThaiCid,
  findUserByUsername,
  getUserDisplayName,
  linkPendingGoogleIdentity,
  getPendingRegistrationClaim,
  normalizeDisplayName,
  normalizeThaiCid,
  validatePasswordLoginInput,
  validateOfficerRegistrationInput,
  verifyPasswordConstantTime,
} from "@/lib/auth";
import { notifyTelegramSafe } from "@/lib/telegram";
import { reportProviderIdLink, type ProviderIdLinkResult } from "@/lib/provider-id-link-events";
import { getPasswordLoginState } from "@/lib/password-login";
import { passwordLoginAllowedFor } from "@/lib/password-login-policy";
import { readRequestIp, recordSecurityEvent } from "@/lib/security";
import { consumeRateLimit } from "@/lib/rate-limit";
import { justReachedLock } from "@/lib/login-lockout";
import { checkLoginLock, countRecentLoginFailures, loginLockMessage, loginLockPolicy, LOGIN_SUCCESS_EVENT } from "@/lib/login-throttle";
import { canBypassMaintenance, isMaintenanceEnabled } from "@/lib/maintenance";
import { safeNextPath } from "@/lib/input-guards";

/** สมัครด้วยรหัสผ่านได้ไม่เกิน 5 ครั้ง/ชั่วโมง/IP */
const REGISTRATION_LIMIT = 5;
const REGISTRATION_WINDOW_MS = 60 * 60 * 1000;

function toQuery(message: string) {
  return encodeURIComponent(message);
}

async function requestDetails() {
  const requestHeaders = await headers();
  return {
    // SEC-08: อ่านตามจำนวนชั้น proxy ที่เชื่อถือได้ ไม่ใช่ค่าแรกของ X-Forwarded-For ที่ปลอมได้
    IP: readRequestIp(requestHeaders),
    "User Agent": requestHeaders.get("user-agent") ?? "unknown",
  };
}

async function recordLoginSecurityEvent(eventType: string, identity: string, detail: string) {
  const context = await requestDetails();
  await recordSecurityEvent({
    eventType,
    ipAddress: context.IP,
    identity,
    path: "/login",
    detail,
  });
  return context;
}

/** N3: แจ้ง Telegram ครั้งเดียวตอนที่บัญชี/IP เพิ่งถูกล็อก (ไม่ใช่ทุกครั้งที่ลองต่อ) */
async function alertIfJustLocked(username: string, clientIp: string, context: Record<string, string>) {
  try {
    const policy = loginLockPolicy();
    const counts = await countRecentLoginFailures(username, clientIp, policy);
    if (!counts.available) return;
    const scope = justReachedLock(counts, policy);
    if (!scope) return;
    const what = scope === "account" ? `บัญชี ${username}` : `IP ${clientIp}`;
    await recordSecurityEvent({
      eventType: "login_lock_triggered",
      ipAddress: clientIp,
      identity: username,
      path: "/login",
      detail: `ล็อก${scope === "account" ? "บัญชี" : " IP"}ชั่วคราว ${policy.windowMinutes} นาที: ${what} ใส่รหัสผ่านผิด ${scope === "account" ? counts.account : counts.ip} ครั้ง`,
      skipBurstAlert: true,
    });
    await notifyTelegramSafe({
      category: "security",
      title: scope === "account" ? "🔒 บัญชีถูกล็อกชั่วคราว (ใส่รหัสผ่านผิดหลายครั้ง)" : "🔒 IP ถูกล็อกชั่วคราว (ไล่เดารหัสผ่านหลายบัญชี)",
      throttle: false,
      details: {
        [scope === "account" ? "บัญชี" : "IP"]: scope === "account" ? username : clientIp,
        "ผิดติดต่อกัน": `${scope === "account" ? counts.account : counts.ip} ครั้งใน ${policy.windowMinutes} นาที`,
        "ปลดล็อกเอง": `หลัง ${policy.windowMinutes} นาที หรือผู้ดูแลกดปลดล็อกที่ ความปลอดภัยระบบ`,
        ...context,
      },
    });
  } catch (error) {
    console.error("[login-lock] alert failed", error instanceof Error ? error.message : error);
  }
}

function loginSystemErrorRedirect(nextPath: string) {
  redirect(
    `/login?tab=password&next=${encodeURIComponent(nextPath)}&error=${toQuery(
      "ระบบเข้าสู่ระบบยังตั้งค่าฐานข้อมูลบน production ไม่ครบ กรุณาตรวจสอบ auth_sessions และ migration สำหรับ password login"
    )}`
  );
}

function maskThaiCid(cid: string) {
  return cid.length === 13 ? `${cid.slice(0, 3)}******${cid.slice(-4)}` : "invalid";
}

/**
 * SEC-07: ลบ loginWithThaiDAction ออกแล้ว (ก.ย. 2569)
 * เดิมรับเลขบัตรประชาชนจากฟอร์มแล้วสร้างเซสชันทันทีโดยไม่ยืนยันตัวตนกับ ThaiD
 * การสร้างเซสชันด้วย ThaiD ต้องเกิดที่ OAuth callback (app/api/auth/thaiid/callback) เท่านั้น
 */

export async function registerFirstTimeAction(formData: FormData) {
  const claim = await getPendingRegistrationClaim();

  if (!claim) {
    redirect(`/login?error=${toQuery("เซสชันยืนยันตัวตนหมดอายุ กรุณาเข้าสู่ระบบใหม่")}`);
  }

  const firstName = normalizeDisplayName(String(formData.get("firstName") ?? ""));
  const lastName = normalizeDisplayName(String(formData.get("lastName") ?? ""));
  const fullName = normalizeDisplayName(`${firstName} ${lastName}`);
  const officerPosition = normalizeDisplayName(String(formData.get("officerPosition") ?? ""));
  const facilityIdRaw = String(formData.get("facilityId") ?? "").trim();
  const facilityId = facilityIdRaw ? Number(facilityIdRaw) : null;

  if (!firstName) {
    redirect(`/register?error=${toQuery("กรุณาระบุชื่อ")}`);
  }
  if (!lastName) {
    redirect(`/register?error=${toQuery("กรุณาระบุนามสกุล")}`);
  }
  if (officerPosition.length < 2 || officerPosition.length > 150) {
    redirect(`/register?error=${toQuery("กรุณาระบุตำแหน่งเจ้าหน้าที่ให้ครบถ้วน")}`);
  }
  if (!facilityId || !Number.isInteger(facilityId)) {
    redirect(`/register?error=${toQuery("กรุณาเลือกหน่วยงานที่สังกัด")}`);
  }

  if (claim.provider === "thaid") {
    const thaiCid = normalizeThaiCid(String(formData.get("thaidCid") ?? ""));
    const emailInput = String(formData.get("email") ?? "").trim().toLowerCase();
    const email = emailInput || undefined;

    if (thaiCid !== claim.cid) {
      redirect(`/register?error=${toQuery("ข้อมูล ThaiD ไม่ตรงกับรอบยืนยันล่าสุด")}`);
    }

    const existingUser = await findUserByThaiCid(thaiCid);
    if (existingUser) {
      await clearPendingRegistrationClaim();
      if (!existingUser.is_active) {
        redirect("/pending-approval");
      }
      await createSession(existingUser.id, "thaid");
      redirect("/dashboard");
    }

    try {
      await createUserFromThaiD({ thaiCid, firstName, lastName, officerPosition, email, facilityId });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "";
      if (errorMessage.includes("Duplicate") || errorMessage.includes("duplicate")) {
        redirect(`/register?error=${toQuery("เลข ThaiD หรืออีเมลนี้ถูกใช้งานแล้ว")}`);
      }
      redirect(`/register?error=${toQuery("เกิดข้อผิดพลาดในการสมัครสมาชิก")}`);
    }
    await notifyTelegramSafe({
      category: "registration",
      title: "มีผู้ลงทะเบียนใหม่ รอการอนุมัติ",
      details: { ชื่อ: fullName, ตำแหน่ง: officerPosition, อีเมล: email, ThaiD: maskThaiCid(thaiCid), หน่วยงาน: facilityId, วิธี: "ThaiD" },
    });
    await clearPendingRegistrationClaim();
    redirect("/pending-approval");
  }

  if (claim.provider === "providerid") {
    const emailInput = String(formData.get("email") ?? "").trim().toLowerCase();
    if (emailInput && (emailInput.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput))) {
      redirect(`/register?error=${toQuery("รูปแบบอีเมลไม่ถูกต้อง")}`);
    }
    if (await findUserByProviderIdHash(claim.subjectHash)) {
      await clearPendingRegistrationClaim();
      redirect(`/login?notice=${toQuery("Provider ID นี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบด้วย Provider ID")}`);
    }
    try {
      await createUserFromProviderId({ subjectHash: claim.subjectHash, firstName, lastName, officerPosition, email: emailInput || null, facilityId });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "";
      if (/duplicate/i.test(errorMessage)) {
        redirect(`/register?error=${toQuery("Provider ID หรืออีเมลนี้ถูกใช้งานแล้ว")}`);
      }
      redirect(`/register?error=${toQuery("เกิดข้อผิดพลาดในการสมัครสมาชิก")}`);
    }
    await notifyTelegramSafe({
      category: "registration",
      title: "มีผู้ลงทะเบียนใหม่ รอการอนุมัติ",
      details: { ชื่อ: fullName, ตำแหน่ง: officerPosition, อีเมล: emailInput || undefined, หน่วยงาน: facilityId, วิธี: "Provider ID" },
    });
    await clearPendingRegistrationClaim();
    redirect("/pending-approval");
  }

  try {
    await createUserFromGoogle({
      googleSub: claim.googleSub,
      firstName,
      lastName,
      officerPosition,
      email: claim.email,
      facilityId,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "";
    if (errorMessage.includes("Duplicate") || errorMessage.includes("duplicate")) {
      redirect(`/register?error=${toQuery("บัญชี Google หรืออีเมลนี้ถูกใช้งานแล้ว")}`);
    }
    redirect(`/register?error=${toQuery("เกิดข้อผิดพลาดในการสมัครสมาชิก")}`);
  }
  await notifyTelegramSafe({
    category: "registration",
    title: "มีผู้ลงทะเบียนใหม่ รอการอนุมัติ",
    details: { ชื่อ: fullName, ตำแหน่ง: officerPosition, อีเมล: claim.email, หน่วยงาน: facilityId, วิธี: "Google" },
  });
  await clearPendingRegistrationClaim();
  redirect("/pending-approval");
}

export async function registerOfficerWithPasswordAction(formData: FormData) {
  if ((await getPasswordLoginState()).mode !== "all") {
    redirect(`/login?error=${toQuery("การลงทะเบียนด้วย Username/Password ถูกปิดโดยผู้ดูแลระบบ กรุณาเข้าสู่ระบบด้วย ThaiD หรือ Google")}`);
  }
  // จำกัดการสมัครต่อ IP กันการยิงสร้างบัญชีรออนุมัติจำนวนมาก/การไล่เดาชื่อผู้ใช้ (แบบ stn-cold-chain)
  const registrationIp = readRequestIp(await headers());
  const gate = consumeRateLimit(`officer-register:${registrationIp}`, REGISTRATION_LIMIT, REGISTRATION_WINDOW_MS);
  if (!gate.allowed) {
    await recordLoginSecurityEvent("officer_registration_rate_limited", registrationIp || "(unknown)", `สมัครเกิน ${REGISTRATION_LIMIT} ครั้งใน 1 ชั่วโมง`);
    redirect(`/login?register=1&error=${toQuery(`ส่งคำขอสมัครบ่อยเกินไป กรุณารอ ${Math.ceil(gate.retryAfterSeconds / 60)} นาทีแล้วลองใหม่`)}`);
  }
  const firstName = normalizeDisplayName(String(formData.get("firstName") ?? ""));
  const lastName = normalizeDisplayName(String(formData.get("lastName") ?? ""));
  const fullName = normalizeDisplayName(`${firstName} ${lastName}`);
  const officerPosition = normalizeDisplayName(String(formData.get("officerPosition") ?? ""));
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const facilityIdRaw = String(formData.get("facilityId") ?? "").trim();
  const facilityId = facilityIdRaw ? Number(facilityIdRaw) : null;

  const inputError = validateOfficerRegistrationInput({
    firstName,
    lastName,
    officerPosition,
    email,
    username,
    password,
    confirmPassword,
    facilityId,
  });
  if (inputError) {
    await recordLoginSecurityEvent("officer_registration_invalid", username || email || "(empty)", inputError);
    redirect(`/login?register=1&error=${toQuery(inputError)}`);
  }

  if (await findUserByUsername(username)) {
    redirect(`/login?register=1&error=${toQuery("Username นี้ถูกใช้งานแล้ว กรุณาเลือก Username อื่น")}`);
  }

  try {
    await createOfficerFromPassword({
      firstName,
      lastName,
      officerPosition,
      email,
      username,
      password,
      facilityId: facilityId!,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    await recordLoginSecurityEvent("officer_registration_failed", username, message || "Database error");
    if (message.toLowerCase().includes("duplicate")) {
      redirect(`/login?register=1&error=${toQuery("Username หรืออีเมลนี้ถูกใช้งานแล้ว")}`);
    }
    redirect(`/login?register=1&error=${toQuery("ไม่สามารถลงทะเบียนได้ กรุณาลองใหม่")}`);
  }

  await notifyTelegramSafe({
    category: "registration",
    title: "เจ้าหน้าที่ลงทะเบียนใหม่ รอการอนุมัติ",
    details: {
      ชื่อ: fullName,
      ตำแหน่ง: officerPosition,
      อีเมล: email,
      Username: username,
      หน่วยงาน: facilityId,
      วิธี: "Username/Password",
      ...(await requestDetails()),
    },
  });
  redirect("/pending-approval");
}

export async function logoutAction() {
  await destroySession();
  redirect(`/login?notice=${encodeURIComponent("ออกจากระบบเรียบร้อยแล้ว")}`);
}

export async function loginWithPasswordAction(formData: FormData) {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeNextPath(formData.get("next"));

  const passwordLogin = await getPasswordLoginState();
  if (passwordLogin.mode === "off") {
    await recordLoginSecurityEvent("login_password_disabled", username || "(empty)", "พยายามใช้ Username/Password ขณะปิดใช้งาน");
    redirect(`/login?error=${toQuery("การเข้าสู่ระบบด้วย Username/Password ถูกปิดโดยผู้ดูแลระบบ กรุณาเข้าสู่ระบบด้วย ThaiD หรือ Google")}`);
  }

  const inputError = validatePasswordLoginInput(username, password);
  if (inputError) {
    const context = await recordLoginSecurityEvent("login_invalid_input", username || "(empty)", inputError);
    await notifyTelegramSafe({
      category: "security",
      title: "พยายามเข้าสู่ระบบด้วย Username แต่ข้อมูลไม่ครบ",
      details: { Username: username || "(ว่าง)", ...context },
    });
    redirect(`/login?tab=password&next=${encodeURIComponent(nextPath)}&error=${toQuery(inputError)}`);
  }

  // SEC-08: ปฏิเสธก่อนตรวจรหัสผ่าน เมื่อใส่ผิดหลายครั้งเกินไปในช่วงเวลาที่กำหนด
  const clientIp = readRequestIp(await headers());
  // B14: fail closed — if the lock check itself fails (DB down etc.) refuse the attempt rather than
  // allow unlimited password guessing. A missing security_events table is handled inside checkLoginLock.
  let lock: Awaited<ReturnType<typeof checkLoginLock>>;
  try {
    lock = await checkLoginLock(username, clientIp);
  } catch (error) {
    console.error("Login lock check failed", error instanceof Error ? error.message : error);
    redirect(`/login?tab=password&next=${encodeURIComponent(nextPath)}&error=${toQuery("ระบบตรวจสอบการเข้าสู่ระบบขัดข้อง ลองใหม่อีกครั้ง")}`);
  }
  if (lock.locked) {
    await recordSecurityEvent({
      eventType: "login_locked_out",
      ipAddress: clientIp,
      identity: username,
      path: "/login",
      detail: `ถูกจำกัดชั่วคราว (${lock.scope === "account" ? "ต่อบัญชี" : "ต่อ IP"})`,
    });
    redirect(`/login?tab=password&next=${encodeURIComponent(nextPath)}&error=${toQuery(loginLockMessage(lock) ?? "กรุณาลองใหม่ภายหลัง")}`);
  }

  let user;
  try {
    user = await findUserByUsername(username);
  } catch (error) {
    console.error("Password login lookup failed", error);
    loginSystemErrorRedirect(nextPath);
  }

  if (!verifyPasswordConstantTime(password, user?.password_hash) || !user) {
    const context = await recordLoginSecurityEvent("login_failed_password", username, "Username/Password ไม่ถูกต้อง");
    await notifyTelegramSafe({
      category: "security",
      title: "เข้าสู่ระบบไม่สำเร็จ",
      details: { Username: username, วิธี: "Username/Password", ...context },
    });
    await alertIfJustLocked(username, clientIp, context);
    redirect(`/login?tab=password&next=${encodeURIComponent(nextPath)}&error=${toQuery("Username หรือรหัสผ่านไม่ถูกต้อง")}`);
  }

  if (user.is_active === 0) {
    const context = await recordLoginSecurityEvent("login_pending_account", username, "บัญชียังไม่ได้รับอนุมัติ");
    await notifyTelegramSafe({
      category: "security",
      title: "บัญชีที่ยังไม่ได้รับอนุมัติพยายามเข้าสู่ระบบ",
      details: { ผู้ใช้: getUserDisplayName(user), Username: username, ...context },
    });
    redirect("/pending-approval");
  }
  if (!user.is_active) {
    redirect(`/login?tab=password&next=${encodeURIComponent(nextPath)}&error=${toQuery("บัญชีผู้ใช้ถูกระงับการใช้งาน")}`);
  }

  // ปิด Username/Password สำหรับเจ้าหน้าที่ (เฉพาะผู้ดูแลระบบ): ตรวจหลังยืนยันรหัสผ่าน เพื่อไม่บอกใบ้ว่าบัญชีใดเป็นแอดมิน
  if (!passwordLoginAllowedFor(passwordLogin.mode, user.role)) {
    await recordLoginSecurityEvent("login_password_disabled", username, "บัญชีนี้ต้องเข้าสู่ระบบด้วย ThaiD หรือ Google");
    redirect(`/login?error=${toQuery("การเข้าสู่ระบบด้วย Username/Password ถูกปิดโดยผู้ดูแลระบบ กรุณาเข้าสู่ระบบด้วย ThaiD หรือ Google")}`);
  }

  // ปิดปรับปรุงระบบ: รับเฉพาะผู้ดูแลระบบ (ตรวจหลังยืนยันรหัสผ่าน เพื่อไม่ให้บอกใบ้ว่าบัญชีใดเป็นแอดมิน)
  if (!canBypassMaintenance(user) && (await isMaintenanceEnabled())) {
    await recordLoginSecurityEvent("login_blocked_maintenance", username, "ระบบอยู่ระหว่างปิดปรับปรุง");
    redirect("/maintenance");
  }

  let providerIdLink: string | null = null;
  try {
    providerIdLink = (await linkPendingGoogleIdentity(user)).providerId;
    await createSession(user.id, "password");
  } catch (error) {
    console.error("Password login session creation failed", error);
    loginSystemErrorRedirect(nextPath);
  }

  // SEC-08: บันทึกความสำเร็จเพื่อล้างตัวนับความล้มเหลวของบัญชีนี้
  await recordSecurityEvent({
    eventType: LOGIN_SUCCESS_EVENT,
    ipAddress: clientIp,
    identity: username,
    path: "/login",
    detail: "เข้าสู่ระบบด้วย Username/Password สำเร็จ",
    // เข้าสู่ระบบสำเร็จบ่อย ๆ จากสำนักงานเดียวกันเป็นเรื่องปกติ ไม่ต้องแจ้งเตือน
    skipBurstAlert: true,
  });

  await notifyTelegramSafe({
    category: "security",
    title: "เข้าสู่ระบบสำเร็จ",
    throttle: false,
    details: { ผู้ใช้: getUserDisplayName(user), Username: username, วิธี: "Username/Password", ...(await requestDetails()) },
  });
  const linkPage = await reportProviderIdLink(providerIdLink as ProviderIdLinkResult, { user: getUserDisplayName(user), ip: clientIp, path: "/login", method: "Username/Password" });
  redirect(linkPage ?? nextPath);
}
