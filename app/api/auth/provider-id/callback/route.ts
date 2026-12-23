import { NextRequest, NextResponse } from "next/server";

import {
  clearPendingRegistrationClaim,
  createSession,
  findUserByProviderIdHash,
  getUserDisplayName,
  setPendingProviderIdRegistrationClaim,
} from "@/lib/auth";
import {
  exchangeProviderIdentity,
  hashProviderSubject,
  providerStateMatches,
  ProviderIdError,
  PROVIDER_ID_NEXT_COOKIE,
  PROVIDER_ID_STATE_COOKIE,
  readProviderCallback,
} from "@/lib/provider-id";
import { getProviderIdLoginConfig } from "@/lib/provider-id-status";
import { notifyTelegramSafe } from "@/lib/telegram";
import { countRecentSecurityEventsByIp, readRequestIp, recordSecurityEvent } from "@/lib/security";
import { safeNextPath } from "@/lib/input-guards";
import { withBasePath, COOKIE_PATH } from "@/lib/base-path";
import { getPublicRequestOrigin, getPublicRequestUrl } from "@/lib/request-url";
import { canBypassMaintenance, isMaintenanceEnabled } from "@/lib/maintenance";

/** ล้มเหลวจาก IP เดียวเกินจำนวนนี้ใน 15 นาที → ปฏิเสธก่อนเรียก Health ID (กันลองซ้ำ/ยิง callback) */
const MAX_IP_FAILURES = 20;
const FAILURE_WINDOW_MINUTES = 15;
const FAILURE_EVENTS = ["providerid_login_failed", "providerid_state_mismatch"] as const;

function done(url: URL) {
  const response = NextResponse.redirect(url);
  response.cookies.delete({ name: PROVIDER_ID_STATE_COOKIE, path: COOKIE_PATH });
  response.cookies.delete({ name: PROVIDER_ID_NEXT_COOKIE, path: COOKIE_PATH });
  return response;
}

function loginUrl(req: NextRequest, message: string, nextPath = "/dashboard") {
  const url = getPublicRequestUrl(req, withBasePath("/login"));
  url.searchParams.set("error", message);
  if (nextPath !== "/dashboard") url.searchParams.set("next", nextPath);
  return url;
}

function requestDetails(req: NextRequest) {
  return { IP: readRequestIp(req.headers), "User Agent": req.headers.get("user-agent") ?? "unknown" };
}

async function securityEvent(req: NextRequest, eventType: string, detail: string, identity?: string) {
  const context = requestDetails(req);
  await recordSecurityEvent({ eventType, ipAddress: context.IP, identity, path: req.nextUrl.pathname, detail });
  return context;
}

export async function GET(req: NextRequest) {
  // อ่าน state แล้วลบทิ้งทุกครั้ง (done() ลบ cookie) — ใช้ได้ครั้งเดียว
  const config = await getProviderIdLoginConfig(getPublicRequestOrigin(req));
  const nextPath = safeNextPath(req.cookies.get(PROVIDER_ID_NEXT_COOKIE)?.value);
  const stateCookie = req.cookies.get(PROVIDER_ID_STATE_COOKIE)?.value;
  const queryState = req.nextUrl.searchParams.get("state")?.trim();

  if (!config.enabled) return done(loginUrl(req, config.reason ?? "Provider ID ไม่พร้อมใช้งาน", nextPath));
  if (!providerStateMatches(stateCookie, queryState, config.environment)) {
    const context = await securityEvent(req, "providerid_state_mismatch", "OAuth state ไม่ถูกต้อง");
    await notifyTelegramSafe({ category: "security", title: "ตรวจพบ Provider ID state ไม่ถูกต้อง", details: context });
    return done(loginUrl(req, "เซสชัน Provider ID ไม่ถูกต้องหรือหมดเวลา กรุณาลองใหม่", nextPath));
  }
  const callback = readProviderCallback(req.nextUrl.searchParams);
  if (callback.kind === "denied") {
    await securityEvent(req, "providerid_login_cancelled", `Health ID ตอบกลับ: ${callback.error}`);
    return done(loginUrl(req, "ยกเลิกการยืนยันตัวตนกับ Health ID แล้ว", nextPath));
  }
  if (callback.kind === "failed") {
    await securityEvent(req, "providerid_login_failed", "ไม่มี code หรือ code ผิดรูปแบบ");
    return done(loginUrl(req, "ไม่ได้รับรหัสยืนยันจาก Health ID กรุณาลองใหม่", nextPath));
  }
  if ((await countRecentSecurityEventsByIp(readRequestIp(req.headers), FAILURE_EVENTS, FAILURE_WINDOW_MINUTES)) >= MAX_IP_FAILURES) {
    await securityEvent(req, "providerid_rate_limited", `ล้มเหลวเกิน ${MAX_IP_FAILURES} ครั้งใน ${FAILURE_WINDOW_MINUTES} นาที`);
    return done(loginUrl(req, `ลองเข้าสู่ระบบด้วย Provider ID หลายครั้งเกินไป กรุณารอ ${FAILURE_WINDOW_MINUTES} นาทีแล้วลองใหม่`, nextPath));
  }
  const code = callback.code;

  try {
    const identity = await exchangeProviderIdentity(config, code);
    const subjectHash = hashProviderSubject(config.bindingKey, config.environment, identity.accountId);
    const displayName = `${identity.firstName} ${identity.lastName}`.trim();
    const user = await findUserByProviderIdHash(subjectHash);

    if (!user) {
      await setPendingProviderIdRegistrationClaim({ subjectHash, firstName: identity.firstName, lastName: identity.lastName, email: identity.email });
      await securityEvent(req, "providerid_link_pending", "Provider ID ยังไม่ผูกบัญชี", displayName);
      return done(getPublicRequestUrl(req, withBasePath("/login/?providerid=link")));
    }
    if (!user.is_active) {
      const context = await securityEvent(req, "login_pending_account", "Provider ID", getUserDisplayName(user));
      await notifyTelegramSafe({ category: "security", title: "บัญชีที่ยังไม่ได้รับอนุมัติพยายามเข้าสู่ระบบ", details: { ผู้ใช้: getUserDisplayName(user), วิธี: "Provider ID", ...context } });
      return done(getPublicRequestUrl(req, withBasePath("/pending-approval")));
    }
    if (!canBypassMaintenance(user) && (await isMaintenanceEnabled())) return done(getPublicRequestUrl(req, withBasePath("/maintenance")));

    await clearPendingRegistrationClaim();
    await createSession(user.id, "providerid");
    await notifyTelegramSafe({ category: "security", title: "เข้าสู่ระบบสำเร็จ", throttle: false, details: { ผู้ใช้: getUserDisplayName(user), วิธี: "Provider ID", ...requestDetails(req) } });
    return done(getPublicRequestUrl(req, withBasePath(nextPath)));
  } catch (error) {
    const message = error instanceof ProviderIdError ? error.message : "ไม่สามารถเข้าสู่ระบบด้วย Provider ID ได้ กรุณาลองใหม่";
    const reason = error instanceof ProviderIdError ? error.code : error instanceof Error ? error.message.slice(0, 200) : "unknown";
    const context = await securityEvent(req, "providerid_login_failed", reason);
    if (!(error instanceof ProviderIdError) || error.code !== "no_provider") {
      await notifyTelegramSafe({ category: "security", title: "Provider ID login ไม่สำเร็จ", details: { สาเหตุ: reason, ...context } });
    }
    return done(loginUrl(req, message, nextPath));
  }
}
