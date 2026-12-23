import "server-only";

import { COOKIE_PATH } from "@/lib/base-path";
import crypto from "node:crypto";

import type { RowDataPacket } from "mysql2/promise";
import { cookies, headers } from "next/headers";

import { executeStatement, selectRows } from "@/lib/mysql";
import { isMissingSchemaError } from "@/lib/schema-errors";
import { secureCookiesEnabled } from "@/lib/cookie-security";
import { googleLinkForLogin } from "@/lib/google-link";
import { providerIdLinkForLogin } from "@/lib/provider-id-link";
import { passwordPolicyError } from "@/lib/password-policy";
import { readRequestIp } from "@/lib/request-ip";
import type { LoginMethod } from "@/lib/session-meta";

const SESSION_COOKIE_NAME = "atacs_session";
const REGISTRATION_COOKIE_NAME = "atacs_registration_claim";
const SESSION_TTL_DAYS = Number(process.env.AUTH_SESSION_DAYS ?? 7);
const SESSION_IDLE_TIMEOUT_MINUTES = Number(process.env.AUTH_IDLE_TIMEOUT_MINUTES ?? 15);
const THAI_CID_ENCRYPTION_PREFIX = "thcid:v1:";

type UserRecord = RowDataPacket & {
  id: number;
  thaid_cid: string | null;
  thaid_cid_hash?: string | null;
  /** SEC-04: ผู้ดูแลระบบอนุญาตให้ผูก ThaiD ครั้งแรกด้วยชื่อ-นามสกุล (database/add_thaid_link_approval.sql) */
  thaid_link_enabled?: number | null;
  /** SEC-04: HMAC ของเลขบัตรที่ผู้ดูแลระบบบันทึกไว้ล่วงหน้าให้บัญชีนี้ */
  thaid_link_expected_hash?: string | null;
  google_sub: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  username: string | null;
  password_hash: string | null;
  role: "admin" | "officer" | "viewer";
  is_active: number;
};

type SessionUserRow = RowDataPacket & {
  id: number;
  thaid_cid: string | null;
  thaid_cid_hash?: string | null;
  first_name: string;
  last_name: string;
  email: string | null;
  role: "admin" | "officer" | "viewer";
  facility_id: number | null;
  session_expires_at: Date;
};

type ThaiDRegistrationClaim = {
  provider: "thaid";
  cid: string;
  displayName: string;
  issuedAt: number;
};

type GoogleRegistrationClaim = {
  provider: "google";
  googleSub: string;
  email: string;
  displayName: string;
  issuedAt: number;
};

type ProviderIdRegistrationClaim = {
  provider: "providerid";
  /** HMAC ของ account_id (lib/provider-id.ts) ไม่ใช่ค่าดิบ */
  subjectHash: string;
  firstName: string;
  lastName: string;
  email: string | null;
  displayName: string;
  issuedAt: number;
};

export type RegistrationClaim = ThaiDRegistrationClaim | GoogleRegistrationClaim | ProviderIdRegistrationClaim;

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret) {
    throw new Error("AUTH_SECRET is required");
  }
  return secret;
}

function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function isValidThaiCid(value: string) {
  return /^\d{13}$/.test(value);
}

function nowPlusDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

function getSessionIdleTimeoutMinutes() {
  return Number.isFinite(SESSION_IDLE_TIMEOUT_MINUTES) ? Math.max(1, Math.floor(SESSION_IDLE_TIMEOUT_MINUTES)) : 15;
}

function signClaimPayload(payloadBase64: string) {
  return crypto.createHmac("sha256", getAuthSecret()).update(payloadBase64).digest("hex");
}

function readRequiredKeyEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is required`);
  }

  if (/^[0-9a-fA-F]{64}$/.test(value)) {
    return Buffer.from(value, "hex");
  }

  try {
    const decoded = Buffer.from(value, "base64");
    if (decoded.length === 32) {
      return decoded;
    }
  } catch {
    // Ignore and fail below.
  }

  throw new Error(`${name} must be a 32-byte key in hex (64 chars) or base64`);
}

function getThaiCidEncryptionKey() {
  return readRequiredKeyEnv("THAID_CID_ENCRYPTION_KEY");
}

function getThaiCidHashKey() {
  const explicit = process.env.THAID_CID_HASH_KEY?.trim();
  if (!explicit) {
    return getThaiCidEncryptionKey();
  }
  return readRequiredKeyEnv("THAID_CID_HASH_KEY");
}

export function hashThaiCidForLookup(thaiCid: string) {
  return crypto.createHmac("sha256", getThaiCidHashKey()).update(thaiCid, "utf8").digest("hex");
}

export function encryptThaiCidForStorage(thaiCid: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getThaiCidEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(thaiCid, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${THAI_CID_ENCRYPTION_PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptThaiCidFromStorage(storedThaiCid: string | null | undefined) {
  if (!storedThaiCid) {
    return null;
  }

  if (/^\d{13}$/.test(storedThaiCid)) {
    return storedThaiCid;
  }

  if (!storedThaiCid.startsWith(THAI_CID_ENCRYPTION_PREFIX)) {
    return null;
  }

  const payload = storedThaiCid.slice(THAI_CID_ENCRYPTION_PREFIX.length);
  const [ivB64, tagB64, cipherB64] = payload.split(".");
  if (!ivB64 || !tagB64 || !cipherB64) {
    return null;
  }

  try {
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const ciphertext = Buffer.from(cipherB64, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", getThaiCidEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    return /^\d{13}$/.test(plain) ? plain : null;
  } catch {
    return null;
  }
}

function encodeClaim(claim: RegistrationClaim) {
  const payloadBase64 = Buffer.from(JSON.stringify(claim), "utf8").toString("base64url");
  const signature = signClaimPayload(payloadBase64);
  return `${payloadBase64}.${signature}`;
}

function decodeClaim(value: string): RegistrationClaim | null {
  const [payloadBase64, signature] = value.split(".");

  if (!payloadBase64 || !signature) {
    return null;
  }

  const expected = Buffer.from(signClaimPayload(payloadBase64), "utf8");
  const received = Buffer.from(signature, "utf8");
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, "base64url").toString("utf8")) as {
      provider?: string;
      cid?: string;
      googleSub?: string;
      email?: string | null;
      displayName?: string;
      issuedAt?: number;
      subjectHash?: string;
      firstName?: string;
      lastName?: string;
    };

    if (payload.provider === "providerid" && payload.subjectHash && /^[0-9a-f]{64}$/.test(payload.subjectHash) && payload.displayName && payload.issuedAt) {
      return {
        provider: "providerid",
        subjectHash: payload.subjectHash,
        firstName: payload.firstName ?? "",
        lastName: payload.lastName ?? "",
        email: payload.email ?? null,
        displayName: payload.displayName,
        issuedAt: payload.issuedAt,
      };
    }

    if (
      payload.provider === "thaid" &&
      payload.cid &&
      isValidThaiCid(payload.cid) &&
      payload.displayName &&
      payload.issuedAt
    ) {
      return {
        provider: "thaid",
        cid: payload.cid,
        displayName: payload.displayName,
        issuedAt: payload.issuedAt,
      };
    }

    if (payload.provider === "google" && payload.googleSub && payload.email && payload.displayName && payload.issuedAt) {
      return {
        provider: "google",
        googleSub: payload.googleSub,
        email: payload.email,
        displayName: payload.displayName,
        issuedAt: payload.issuedAt,
      };
    }

    // Support ThaiD claims issued before registration claims became provider-aware.
    if (!payload.provider && payload.cid && isValidThaiCid(payload.cid) && payload.displayName && payload.issuedAt) {
      return {
        provider: "thaid",
        cid: payload.cid,
        displayName: payload.displayName,
        issuedAt: payload.issuedAt,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function normalizeThaiCid(value: string) {
  return value.replace(/[^0-9]/g, "").trim();
}

export function normalizeDisplayName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function splitDisplayName(value: string) {
  const normalized = normalizeDisplayName(value);
  if (!normalized) {
    return { firstName: "", lastName: "" };
  }
  const [firstName, ...lastNameParts] = normalized.split(" ");
  return { firstName, lastName: lastNameParts.join(" ") };
}

export function composeDisplayName(firstName: string, lastName: string) {
  return normalizeDisplayName(`${firstName} ${lastName}`);
}

export function getUserDisplayName(user: { first_name: string; last_name: string }) {
  return composeDisplayName(user.first_name, user.last_name);
}

function hydrateUserRecord(row: UserRecord) {
  return {
    ...row,
    thaid_cid: decryptThaiCidFromStorage(row.thaid_cid),
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const separatorIndex = stored.indexOf(":");
  if (separatorIndex === -1) {
    return false;
  }
  const salt = stored.slice(0, separatorIndex);
  const hash = stored.slice(separatorIndex + 1);
  try {
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(derived, "hex"));
  } catch {
    return false;
  }
}

// S13: ตรวจรหัสผ่านกับ hash หลอกเมื่อไม่พบผู้ใช้ เวลาตอบจึงเท่ากัน เดาชื่อผู้ใช้จากความเร็วไม่ได้
const DUMMY_PASSWORD_HASH = `${"0".repeat(32)}:${"0".repeat(128)}`;

/** ตรวจรหัสผ่านโดยใช้เวลาเท่ากันทั้งกรณีมี/ไม่มีผู้ใช้ */
export function verifyPasswordConstantTime(password: string, stored: string | null | undefined): boolean {
  const ok = verifyPassword(password, stored || DUMMY_PASSWORD_HASH);
  return Boolean(stored) && ok;
}

export function validatePasswordLoginInput(username: string, password: string) {
  if (!username) {
    return "กรุณาระบุ Username";
  }
  if (password.length < 1) {
    return "กรุณาระบุรหัสผ่าน";
  }
  return null;
}

export function validateOfficerRegistrationInput(input: {
  firstName: string;
  lastName: string;
  officerPosition: string;
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
  facilityId: number | null;
}) {
  if (input.firstName.length < 1) return "กรุณาระบุชื่อ";
  if (input.lastName.length < 1) return "กรุณาระบุนามสกุล";
  if (`${input.firstName} ${input.lastName}`.trim().length < 3) return "กรุณาระบุชื่อ-นามสกุลให้ครบถ้วน";
  if (input.officerPosition.length < 2 || input.officerPosition.length > 150) {
    return "กรุณาระบุตำแหน่งเจ้าหน้าที่ให้ครบถ้วน";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) return "กรุณาระบุอีเมลให้ถูกต้อง";
  if (!/^[a-zA-Z0-9._-]{4,50}$/.test(input.username)) {
    return "Username ต้องมี 4-50 ตัว และใช้เฉพาะ a-z, 0-9, จุด, ขีดกลาง หรือขีดล่าง";
  }
  const policyError = passwordPolicyError(input.password, { username: input.username });
  if (policyError) return policyError;
  if (input.password !== input.confirmPassword) return "ยืนยันรหัสผ่านไม่ตรงกัน";
  if (!input.facilityId || !Number.isInteger(input.facilityId)) return "กรุณาเลือกหน่วยงานที่สังกัด";
  return null;
}

export async function findUserByThaiCid(thaiCid: string): Promise<UserRecord | null> {
  const thaiCidHash = hashThaiCidForLookup(thaiCid);
  const rows = await selectRows<UserRecord>(
    `
      SELECT id, thaid_cid, thaid_cid_hash, NULL AS google_sub, first_name, last_name, email, username, password_hash, role, is_active
      FROM users
      WHERE thaid_cid_hash = ? OR thaid_cid = ?
      LIMIT 1
    `,
    [thaiCidHash, thaiCid]
  );

  if (!rows[0]) {
    return null;
  }

  const row = rows[0];
  const decryptedThaiCid = decryptThaiCidFromStorage(row.thaid_cid);
  const isLegacyPlaintext = row.thaid_cid === thaiCid && !row.thaid_cid?.startsWith(THAI_CID_ENCRYPTION_PREFIX);

  if (decryptedThaiCid === thaiCid && (isLegacyPlaintext || row.thaid_cid_hash !== thaiCidHash)) {
    await executeStatement(
      `UPDATE users SET thaid_cid = ?, thaid_cid_hash = ? WHERE id = ?`,
      [encryptThaiCidForStorage(thaiCid), thaiCidHash, row.id]
    );
    return { ...row, thaid_cid: thaiCid, thaid_cid_hash: thaiCidHash };
  }

  return hydrateUserRecord(row);
}

// Call only with identity claims returned by the verified ThaiD OAuth exchange.
// Never use names supplied by a login form to link an account.
export async function findOrLinkUserByVerifiedThaiD(input: {
  thaiCid: string;
  firstName: string;
  lastName: string;
}): Promise<UserRecord | null> {
  if (!/^\d{13}$/.test(input.thaiCid)) {
    throw new Error("ข้อมูลยืนยันตัวตน ThaiD ไม่ถูกต้อง");
  }

  const existingUser = await findUserByThaiCid(input.thaiCid);
  if (existingUser) return existingUser;

  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  if (!firstName || !lastName) {
    throw new Error("ThaiD ไม่ส่งชื่อและนามสกุลสำหรับเชื่อมต่อบัญชีครั้งแรก กรุณาติดต่อผู้ดูแลระบบ");
  }

  // Binary comparisons preserve Thai marks; do not fuzzy-match, strip titles,
  // or exclude linked/inactive namesakes when checking for ambiguity.
  const nameFilter = `FROM users
     WHERE CAST(TRIM(first_name) AS BINARY) = CAST(? AS BINARY)
       AND CAST(TRIM(last_name) AS BINARY) = CAST(? AS BINARY)
     LIMIT 2`;
  // `thaidLinkColumnsPresent` = false เมื่อยังไม่ได้รัน database/add_thaid_link_approval.sql
  let thaidLinkColumnsPresent = true;
  const matches = await selectRows<UserRecord>(
    `SELECT id, thaid_cid, thaid_cid_hash, NULL AS google_sub, first_name, last_name,
            email, username, password_hash, role, is_active,
            thaid_link_enabled, thaid_link_expected_hash
     ${nameFilter}`,
    [firstName, lastName]
  ).catch(async (error) => {
    if (!isMissingSchemaError(error)) throw error;
    thaidLinkColumnsPresent = false;
    return selectRows<UserRecord>(
      `SELECT id, thaid_cid, thaid_cid_hash, NULL AS google_sub, first_name, last_name,
              email, username, password_hash, role, is_active
       ${nameFilter}`,
      [firstName, lastName]
    );
  });
  if (matches.length === 0) return null;
  if (matches.length > 1) {
    throw new Error("พบชื่อ–นามสกุลซ้ำในระบบ กรุณาติดต่อผู้ดูแลระบบเพื่อเชื่อมต่อ ThaiD");
  }

  const candidate = matches[0];
  if (candidate.thaid_cid || candidate.thaid_cid_hash) {
    throw new Error("บัญชีชื่อนี้เชื่อมต่อ ThaiD ไว้แล้ว กรุณาติดต่อผู้ดูแลระบบ");
  }

  // Preserve the existing pending-approval flow without linking inactive users.
  if (!candidate.is_active) return hydrateUserRecord(candidate);

  /**
   * SEC-04: ห้ามผูกบัญชีด้วยชื่อ-นามสกุลอย่างเดียว
   * - บัญชีบทบาท admin ห้ามผูกอัตโนมัติเสมอ (แม้ยังไม่ได้รัน migration)
   * - บัญชีอื่นต้องให้ผู้ดูแลระบบเปิด thaid_link_enabled หรือบันทึก thaid_link_expected_hash ไว้ก่อน
   * - ถ้ายังไม่ได้รัน migration (ไม่มีคอลัมน์ดังกล่าว) ห้ามผูกเลย
   */
  if (candidate.role === "admin") {
    throw new Error("บัญชีผู้ดูแลระบบต้องให้ผู้ดูแลระบบเป็นผู้เชื่อมต่อ ThaiD ให้ ไม่สามารถเชื่อมต่ออัตโนมัติได้");
  }
  if (!thaidLinkColumnsPresent) {
    // Without the approval columns there is no admin consent to check: never link by name alone.
    throw new Error("ระบบยังไม่พร้อมเชื่อมต่อ ThaiD กับบัญชีเดิม กรุณาแจ้งผู้ดูแลระบบให้รัน database/add_thaid_link_approval.sql");
  }
  {
    const expectedHash = (candidate.thaid_link_expected_hash ?? "").trim().toLowerCase();
    const matchesExpectedCid = expectedHash.length > 0 && expectedHash === hashThaiCidForLookup(input.thaiCid).toLowerCase();
    if (!matchesExpectedCid && Number(candidate.thaid_link_enabled ?? 0) !== 1) {
      throw new Error("บัญชีนี้ยังไม่ได้เปิดให้เชื่อมต่อ ThaiD กรุณาติดต่อผู้ดูแลระบบเพื่อเปิดสิทธิ์ก่อน");
    }
  }

  const encryptedCid = encryptThaiCidForStorage(input.thaiCid);
  const cidHash = hashThaiCidForLookup(input.thaiCid);
  const result = await executeStatement(
    `UPDATE users SET thaid_cid = ?, thaid_cid_hash = ?
     WHERE id = ? AND is_active = 1
       AND (thaid_cid IS NULL OR thaid_cid = '')
       AND (thaid_cid_hash IS NULL OR thaid_cid_hash = '')
       AND CAST(TRIM(first_name) AS BINARY) = CAST(? AS BINARY)
       AND CAST(TRIM(last_name) AS BINARY) = CAST(? AS BINARY)`,
    [encryptedCid, cidHash, candidate.id, firstName, lastName]
  );
  if (result.affectedRows !== 1) {
    throw new Error("ข้อมูลบัญชีเปลี่ยนระหว่างเชื่อมต่อ ThaiD กรุณาลองเข้าสู่ระบบใหม่");
  }

  // Reload account status and permissions after the conditional update.
  const linkedUser = await findUserByThaiCid(input.thaiCid);
  if (!linkedUser || linkedUser.id !== candidate.id) {
    throw new Error("ไม่สามารถยืนยันการเชื่อมต่อ ThaiD ได้ กรุณาลองเข้าสู่ระบบใหม่");
  }
  return linkedUser;
}

export async function findUserByUsername(username: string): Promise<UserRecord | null> {
  const rows = await selectRows<UserRecord & RowDataPacket>(
    `SELECT id, thaid_cid, thaid_cid_hash, NULL AS google_sub, first_name, last_name, email, username, password_hash, role, is_active
     FROM users WHERE username = ? LIMIT 1`,
    [username]
  );

  return rows[0] ? hydrateUserRecord(rows[0]) : null;
}

export async function findUserByGoogleSub(googleSub: string): Promise<UserRecord | null> {
  const rows = await selectRows<UserRecord>(
    `SELECT id, thaid_cid, thaid_cid_hash, google_sub, first_name, last_name, email, username, password_hash, role, is_active
     FROM users WHERE google_sub = ? LIMIT 1`,
    [googleSub]
  );
  return rows[0] ? hydrateUserRecord(rows[0]) : null;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const rows = await selectRows<UserRecord>(
    `SELECT id, thaid_cid, thaid_cid_hash, google_sub, first_name, last_name, email, username, password_hash, role, is_active
     FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1`,
    [email]
  );
  return rows[0] ? hydrateUserRecord(rows[0]) : null;
}

async function setPendingRegistrationClaim(claim: RegistrationClaim) {
  const cookieStore = await cookies();
  const token = encodeClaim(claim);

  cookieStore.set(REGISTRATION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookiesEnabled(),
    path: COOKIE_PATH,
    maxAge: 10 * 60,
  });
}

export async function setPendingThaiDRegistrationClaim(thaiCid: string, displayName: string) {
  await setPendingRegistrationClaim({
    provider: "thaid",
    cid: thaiCid,
    displayName,
    issuedAt: Date.now(),
  });
}

export async function setPendingGoogleRegistrationClaim(googleSub: string, email: string, displayName: string) {
  await setPendingRegistrationClaim({
    provider: "google",
    googleSub,
    email,
    displayName,
    issuedAt: Date.now(),
  });
}

export async function setPendingProviderIdRegistrationClaim(input: { subjectHash: string; firstName: string; lastName: string; email: string | null }) {
  await setPendingRegistrationClaim({
    provider: "providerid",
    ...input,
    displayName: normalizeDisplayName(`${input.firstName} ${input.lastName}`) || "ผู้ใช้ Provider ID",
    issuedAt: Date.now(),
  });
}

export async function findUserByProviderIdHash(subjectHash: string): Promise<UserRecord | null> {
  const rows = await selectRows<UserRecord>(
    `SELECT id, thaid_cid, thaid_cid_hash, google_sub, first_name, last_name, email, username, password_hash, role, is_active
     FROM users WHERE provider_id_hash = ? LIMIT 1`,
    [subjectHash]
  );
  return rows[0] ? hydrateUserRecord(rows[0]) : null;
}

export async function createUserFromProviderId(input: {
  subjectHash: string;
  firstName: string;
  lastName: string;
  officerPosition: string;
  email?: string | null;
  facilityId: number;
}) {
  const result = await executeStatement(
    `INSERT INTO users (provider_id_hash, first_name, last_name, officer_position, email, role, facility_id, is_active)
     VALUES (?, ?, ?, ?, ?, 'officer', ?, 0)`,
    [input.subjectHash, input.firstName, input.lastName, input.officerPosition, input.email || null, input.facilityId]
  );
  return result.insertId;
}

export async function getPendingRegistrationClaim() {
  const cookieStore = await cookies();
  const token = cookieStore.get(REGISTRATION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  const claim = decodeClaim(token);
  if (!claim) {
    return null;
  }

  const tenMinutesMs = 10 * 60 * 1000;
  if (Date.now() - claim.issuedAt > tenMinutesMs) {
    return null;
  }

  return claim;
}

export async function clearPendingRegistrationClaim() {
  const cookieStore = await cookies();
  cookieStore.delete({ name: REGISTRATION_COOKIE_NAME, path: COOKIE_PATH });
}

export async function createUserFromThaiD(input: {
  thaiCid: string;
  firstName: string;
  lastName: string;
  officerPosition: string;
  email?: string;
  facilityId?: number | null;
}) {
  const encryptedThaiCid = encryptThaiCidForStorage(input.thaiCid);
  const thaiCidHash = hashThaiCidForLookup(input.thaiCid);
  let result;
  try {
    result = await executeStatement(
      `INSERT INTO users (thaid_cid, thaid_cid_hash, first_name, last_name, officer_position, email, role, facility_id, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 'officer', ?, 0)`,
      [encryptedThaiCid, thaiCidHash, input.firstName, input.lastName, input.officerPosition, input.email || null, input.facilityId ?? null]
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.includes("Unknown column") && msg.includes("facility_id")) {
      result = await executeStatement(
        `INSERT INTO users (thaid_cid, thaid_cid_hash, first_name, last_name, email, role, is_active)
         VALUES (?, ?, ?, ?, ?, 'officer', 0)`,
        [encryptedThaiCid, thaiCidHash, input.firstName, input.lastName, input.email || null]
      );
    } else {
      throw error;
    }
  }

  const createdRows = await selectRows<SessionUserRow>(
    `
      SELECT id, thaid_cid, first_name, last_name, email, role
      FROM users
      WHERE id = ?
      LIMIT 1
    `,
    [result.insertId]
  );

  return createdRows[0] ? { ...createdRows[0], thaid_cid: decryptThaiCidFromStorage(createdRows[0].thaid_cid) } : null;
}

export async function createUserFromGoogle(input: {
  googleSub: string;
  firstName: string;
  lastName: string;
  officerPosition: string;
  email: string;
  facilityId: number;
}) {
  const result = await executeStatement(
    `INSERT INTO users (google_sub, first_name, last_name, officer_position, email, role, facility_id, is_active)
     VALUES (?, ?, ?, ?, ?, 'officer', ?, 0)`,
    [input.googleSub, input.firstName, input.lastName, input.officerPosition, input.email, input.facilityId]
  );

  const createdRows = await selectRows<SessionUserRow>(
    `SELECT id, thaid_cid, first_name, last_name, email, role, facility_id
     FROM users WHERE id = ? LIMIT 1`,
    [result.insertId]
  );
  return createdRows[0] ?? null;
}

export async function createOfficerFromPassword(input: {
  firstName: string;
  lastName: string;
  officerPosition: string;
  email: string;
  username: string;
  password: string;
  facilityId: number;
}) {
  const result = await executeStatement(
    `INSERT INTO users (first_name, last_name, officer_position, email, username, password_hash, role, facility_id, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 'officer', ?, 0)`,
    [input.firstName, input.lastName, input.officerPosition, input.email, input.username, hashPassword(input.password), input.facilityId]
  );

  return result.insertId;
}

/**
 * Called after a user signed in with the account's own method (password or ThaiD).
 * Links a Google identity that was waiting for this e-mail (see lib/google-link.ts) and drops the claim.
 */
export async function linkPendingGoogleIdentity(user: Pick<UserRecord, "id" | "email" | "google_sub" | "first_name" | "last_name">) {
  const claim = await getPendingRegistrationClaim();
  const googleSub = googleLinkForLogin(claim, user);
  if (googleSub) await linkGoogleIdentity(user.id, googleSub);
  const providerId = await linkPendingProviderId(claim, user);
  await clearPendingRegistrationClaim();
  return { google: Boolean(googleSub), providerId };
}

/** ผลการผูก Provider ID หลังเข้าสู่ระบบด้วยวิธีเดิม: linked | name_mismatch | taken | null (ไม่มีคำขอผูก) */
async function linkPendingProviderId(claim: RegistrationClaim | null, user: Pick<UserRecord, "id" | "first_name" | "last_name">) {
  const decision = providerIdLinkForLogin(claim, user);
  if (!decision || claim?.provider !== "providerid") return null;
  if (decision === "name_mismatch") return "name_mismatch" as const;
  try {
    const result = await executeStatement(
      `UPDATE users SET provider_id_hash = ? WHERE id = ? AND (provider_id_hash IS NULL OR provider_id_hash = ?)`,
      [claim.subjectHash, user.id, claim.subjectHash]
    );
    return result.affectedRows === 1 ? ("linked" as const) : ("taken" as const);
  } catch (error) {
    // uk_users_provider_id_hash: Provider ID นี้ผูกกับบัญชีอื่นอยู่แล้ว
    if (error instanceof Error && /duplicate/i.test(error.message)) return "taken" as const;
    throw error;
  }
}

export async function linkGoogleIdentity(userId: number, googleSub: string) {
  await executeStatement(
    `UPDATE users SET google_sub = ? WHERE id = ? AND (google_sub IS NULL OR google_sub = ?)`,
    [googleSub, userId, googleSub]
  );
}

/** Client IP and user agent of the current request (null outside a request, e.g. in tests). */
async function requestClient(): Promise<{ ip: string | null; userAgent: string | null }> {
  try {
    const headerList = await headers();
    const ip = readRequestIp(headerList);
    return { ip: ip === "unknown" ? null : ip, userAgent: headerList.get("user-agent")?.slice(0, 300) || null };
  } catch {
    return { ip: null, userAgent: null };
  }
}

export async function createSession(userId: number, loginMethod: LoginMethod) {
  const sessionToken = `${crypto.randomUUID()}-${crypto.randomBytes(16).toString("hex")}`;
  const sessionTokenHash = sha256(sessionToken);
  const cookieExpiresAt = nowPlusDays(SESSION_TTL_DAYS);
  const idleTimeoutMinutes = getSessionIdleTimeoutMinutes();
  const client = await requestClient();

  try {
    // SEC2: where and how this session started (admin › ความปลอดภัยระบบ › เซสชัน)
    await executeStatement(
      `
        INSERT INTO auth_sessions (user_id, session_token_hash, expires_at, ip_address, user_agent, login_method, last_seen_at, last_ip)
        VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE), ?, ?, ?, NOW(), ?)
      `,
      [userId, sessionTokenHash, idleTimeoutMinutes, client.ip, client.userAgent, loginMethod, client.ip]
    );
  } catch (error) {
    // database/add_session_metadata.sql not run yet: sign in anyway.
    if (!isMissingSchemaError(error)) throw error;
    await executeStatement(
      `
        INSERT INTO auth_sessions (user_id, session_token_hash, expires_at)
        VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))
      `,
      [userId, sessionTokenHash, idleTimeoutMinutes]
    );
  }

  await executeStatement(
    `
      UPDATE users
      SET last_login_at = NOW()
      WHERE id = ?
    `,
    [userId]
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookiesEnabled(),
    path: COOKIE_PATH,
    expires: cookieExpiresAt,
  });
}

export async function destroySession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    await executeStatement(
      `
        DELETE FROM auth_sessions
        WHERE session_token_hash = ?
      `,
      [sha256(rawToken)]
    );
  }

  cookieStore.delete({ name: SESSION_COOKIE_NAME, path: COOKIE_PATH });
}

/**
 * SEC-09: ยกเลิกเซสชันของผู้ใช้หลังเปลี่ยน/รีเซ็ตรหัสผ่าน
 *
 * keepCurrent = true  ใช้ตอนผู้ใช้เปลี่ยนรหัสผ่านเอง (ยังอยู่ในระบบต่อได้ แต่เครื่องอื่นหลุดหมด)
 * keepCurrent = false ใช้ตอนแอดมินรีเซ็ตให้ (เตะออกทุกเครื่อง)
 * ไม่โยน error เมื่อยังไม่มีตาราง auth_sessions เพื่อไม่ให้การเปลี่ยนรหัสผ่านล้มเหลวทั้งหมด
 */
export async function revokeUserSessions(userId: number, options: { keepCurrent?: boolean } = {}) {
  let currentHash: string | null = null;
  if (options.keepCurrent) {
    try {
      const cookieStore = await cookies();
      const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      currentHash = rawToken ? sha256(rawToken) : null;
    } catch {
      currentHash = null;
    }
  }

  try {
    if (currentHash) {
      await executeStatement("DELETE FROM auth_sessions WHERE user_id = ? AND session_token_hash <> ?", [userId, currentHash]);
    } else {
      await executeStatement("DELETE FROM auth_sessions WHERE user_id = ?", [userId]);
    }
    return { revoked: true };
  } catch (error) {
    if (isMissingSchemaError(error)) return { revoked: false };
    throw error;
  }
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!rawToken) {
    return null;
  }

  const tokenHash = sha256(rawToken);
  let rows: SessionUserRow[] = [];
  try {
    rows = await selectRows<SessionUserRow>(
      `
        SELECT
          u.id,
          u.thaid_cid,
          u.thaid_cid_hash,
          u.first_name,
          u.last_name,
          u.email,
          u.role,
          u.facility_id,
          s.expires_at AS session_expires_at
        FROM auth_sessions s
        INNER JOIN users u ON u.id = s.user_id
        WHERE s.session_token_hash = ?
          AND s.expires_at > NOW()
          AND s.created_at > DATE_SUB(NOW(), INTERVAL ? DAY)
          AND u.is_active = 1
        LIMIT 1
      `,
      [tokenHash, SESSION_TTL_DAYS]
    );
  } catch (error) {
    // B14: the reduced query exists only for databases without users.facility_id yet.
    // Any other failure (connection lost, timeout...) must surface, not be retried and masked.
    if (!isMissingSchemaError(error)) throw error;
    try {
      rows = await selectRows<SessionUserRow>(
        `
          SELECT
            u.id,
            u.thaid_cid,
            u.thaid_cid_hash,
            u.first_name,
            u.last_name,
            u.email,
            u.role,
            s.expires_at AS session_expires_at
          FROM auth_sessions s
          INNER JOIN users u ON u.id = s.user_id
          WHERE s.session_token_hash = ?
            AND s.expires_at > NOW()
            AND s.created_at > DATE_SUB(NOW(), INTERVAL ? DAY)
            AND u.is_active = 1
          LIMIT 1
        `,
        [tokenHash, SESSION_TTL_DAYS]
      );
    } catch (fallbackError) {
      if (!isMissingSchemaError(fallbackError)) throw fallbackError;
      console.error("Session lookup failed", fallbackError instanceof Error ? fallbackError.message : error);
      return null;
    }
  }

  if (!rows[0]) {
    return null;
  }

  let managedAssetFacilityIds: number[] = rows[0].facility_id ? [Number(rows[0].facility_id)] : [];
  if (rows[0].role === "officer" && rows[0].facility_id) {
    try {
      const managedFacilities = await selectRows<RowDataPacket & { id: number }>(
        `
          SELECT target.id
          FROM health_facilities owner
          INNER JOIN health_facilities target
            ON target.district_name = owner.district_name
           AND target.is_active = 1
          WHERE owner.id = ?
            AND (
              target.id = owner.id
              OR (
                REPLACE(COALESCE(owner.typecode, ''), ' ', '') LIKE '%สสอ%'
                AND (
                  REPLACE(COALESCE(target.typecode, ''), ' ', '') LIKE '%รพ.สต%'
                  OR REPLACE(COALESCE(target.typecode, ''), ' ', '') LIKE '%ศสช%'
                  OR REPLACE(COALESCE(target.typecode, ''), ' ', '') LIKE '%สอน.%'
                )
              )
            )
          ORDER BY target.id
        `,
        [rows[0].facility_id]
      );
      managedAssetFacilityIds = managedFacilities.map((facility) => Number(facility.id));
    } catch {
      // Keep the officer restricted to their own facility if facility metadata cannot be read.
    }
  }

  try {
    const client = await requestClient();
    await executeStatement(
      `
        UPDATE auth_sessions
        SET expires_at = DATE_ADD(NOW(), INTERVAL ? MINUTE), last_seen_at = NOW(), last_ip = COALESCE(?, last_ip)
        WHERE session_token_hash = ?
      `,
      [getSessionIdleTimeoutMinutes(), client.ip, tokenHash]
    ).catch(async (error) => {
      if (!isMissingSchemaError(error)) throw error;
      await executeStatement(
        `UPDATE auth_sessions SET expires_at = DATE_ADD(NOW(), INTERVAL ? MINUTE) WHERE session_token_hash = ?`,
        [getSessionIdleTimeoutMinutes(), tokenHash]
      );
    });
  } catch {
    // Ignore refresh errors and continue using current session data.
  }

  return {
    id: rows[0].id,
    thaiCid: decryptThaiCidFromStorage(rows[0].thaid_cid),
    fullName: composeDisplayName(rows[0].first_name, rows[0].last_name),
    email: rows[0].email,
    role: rows[0].role,
    facilityId: rows[0].facility_id ?? null,
    managedAssetFacilityIds,
  };
}

export function validateThaiDLoginInput(thaiCid: string, displayName: string) {
  if (!isValidThaiCid(thaiCid)) {
    return "เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก";
  }

  if (!displayName) {
    return "กรุณาระบุชื่อ-นามสกุลจาก ThaiD";
  }

  return null;
}
