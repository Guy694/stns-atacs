import crypto from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { providerAuthorizeUrl, providerIdConfig, PROVIDER_ID_NEXT_COOKIE, PROVIDER_ID_STATE_COOKIE } from "@/lib/provider-id";
import { secureCookiesEnabled } from "@/lib/cookie-security";
import { withBasePath } from "@/lib/base-path";
import { getPublicRequestOrigin, getPublicRequestUrl } from "@/lib/request-url";
import { safeNextPath } from "@/lib/input-guards";

export async function GET(req: NextRequest) {
  const config = providerIdConfig(process.env, getPublicRequestOrigin(req));
  if (!config.enabled) {
    return NextResponse.redirect(getPublicRequestUrl(req, withBasePath(`/login?error=${encodeURIComponent(config.reason ?? "Provider ID ไม่พร้อมใช้งาน")}`)));
  }

  const state = `${crypto.randomUUID()}-${crypto.randomBytes(8).toString("hex")}`;
  const cookie = { httpOnly: true, sameSite: "lax" as const, secure: secureCookiesEnabled(), path: "/", maxAge: 10 * 60 };
  const response = NextResponse.redirect(providerAuthorizeUrl(config, state));
  response.cookies.set(PROVIDER_ID_STATE_COOKIE, state, cookie);
  response.cookies.set(PROVIDER_ID_NEXT_COOKIE, safeNextPath(req.nextUrl.searchParams.get("next")), cookie);
  return response;
}
