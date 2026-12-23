import crypto from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { providerAuthorizeUrl, providerStateCookieValue, PROVIDER_ID_NEXT_COOKIE, PROVIDER_ID_STATE_COOKIE } from "@/lib/provider-id";
import { getProviderIdLoginConfig } from "@/lib/provider-id-status";
import { secureCookiesEnabled } from "@/lib/cookie-security";
import { withBasePath, COOKIE_PATH } from "@/lib/base-path";
import { getPublicRequestOrigin, getPublicRequestUrl } from "@/lib/request-url";
import { safeNextPath } from "@/lib/input-guards";

export async function GET(req: NextRequest) {
  const config = await getProviderIdLoginConfig(getPublicRequestOrigin(req));
  if (!config.enabled) {
    return NextResponse.redirect(getPublicRequestUrl(req, withBasePath(`/login?error=${encodeURIComponent(config.reason ?? "Provider ID ไม่พร้อมใช้งาน")}`)));
  }

  const state = `${crypto.randomUUID()}-${crypto.randomBytes(8).toString("hex")}`;
  const cookie = { httpOnly: true, sameSite: "lax" as const, secure: secureCookiesEnabled(), path: COOKIE_PATH, maxAge: 10 * 60 };
  const response = NextResponse.redirect(providerAuthorizeUrl(config, state));
  response.cookies.set(PROVIDER_ID_STATE_COOKIE, providerStateCookieValue(config.environment, state), cookie);
  response.cookies.set(PROVIDER_ID_NEXT_COOKIE, safeNextPath(req.nextUrl.searchParams.get("next")), cookie);
  return response;
}
