#!/usr/bin/env node
/**
 * generate-seed-users.mjs
 *
 * สร้าง SQL INSERT สำหรับข้อมูล user ตัวอย่าง
 * รันด้วย:  node scripts/generate-seed-users.mjs > database/seed_users.sql
 *
 * ตัวอย่าง user ที่สร้าง:
 *  1. admin       — ThaiD + username/password  (ใช้ได้ทั้งสองช่องทาง)
 *  2. officer1    — ThaiD เท่านั้น
 *  3. officer2    — username/password เท่านั้น (ไม่มี ThaiD)
 */

import crypto from "node:crypto";

// ── hash ตาม format เดียวกับ lib/auth.ts hashPassword() ──────────────────
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function esc(value) {
  if (value === null) return "NULL";
  return `'${String(value).replace(/'/g, "\\'")}'`;
}

// รหัสผ่านสุ่มใหม่ทุกครั้ง (ไม่มีรหัสผ่านตายตัวใน repo สาธารณะ) — ใช้เฉพาะฐานข้อมูลบนเครื่องพัฒนา
function randomPassword() {
  return `Dev-${crypto.randomBytes(9).toString("base64url")}9a`;
}

// ── ข้อมูล user ตัวอย่าง (บุคคลสมมติ) ──────────────────────────────────
const users = [
  {
    thaid_cid: null,
    first_name: "ผู้ดูแล",
    last_name: "ทดสอบ",
    email: "admin@example.test",
    username: "dev_admin",
    password: randomPassword(),
    role: "admin",
    is_active: 1,
    note: "admin — ThaiD + username/password",
  },
  {
    thaid_cid: null,
    first_name: "เจ้าหน้าที่",
    last_name: "ทดสอบหนึ่ง",
    email: "officer1@example.test",
    username: "dev_officer_nopass",
    password: null,
    role: "officer",
    is_active: 1,
    note: "officer — ไม่มีรหัสผ่าน (ใช้ทดสอบบัญชีที่ต้องเข้าด้วย ThaiD/Provider ID)",
  },
  {
    thaid_cid: null,
    first_name: "เจ้าหน้าที่",
    last_name: "ทดสอบสอง",
    email: "officer2@example.test",
    username: "dev_officer",
    password: randomPassword(),
    role: "officer",
    is_active: 1,
    note: "officer — username/password เท่านั้น",
  },
  {
    thaid_cid: null,
    first_name: "เจ้าหน้าที่",
    last_name: "ทดสอบสาม",
    email: null,
    username: "dev_staff",
    password: randomPassword(),
    role: "officer",
    is_active: 1,
    note: "officer — ThaiD + username/password (ไม่มี email)",
  },
];

// ── output SQL ────────────────────────────────────────────────────────────
const lines = [
  "-- ==========================================================",
  "-- seed_users.sql  —  ข้อมูล user ตัวอย่างสำหรับ ATACS",
  "-- สร้างจาก scripts/generate-seed-users.mjs",
  `-- วันที่สร้าง: ${new Date().toISOString()}`,
  "--",
  "-- ⚠️  ไฟล์นี้มีรหัสผ่าน plaintext อยู่ใน comment",
  "--     ห้ามนำขึ้น production โดยไม่เปลี่ยนรหัสผ่าน",
  "-- ==========================================================",
  "",
  "-- รันหลังจาก auth.sql และ add_password_auth.sql แล้วเท่านั้น",
  "",
  "INSERT INTO `users`",
  "  (`thaid_cid`, `first_name`, `last_name`, `email`, `username`, `password_hash`, `role`, `is_active`)",
  "VALUES",
];

const valueRows = users.map((u, i) => {
  const hash = u.password ? hashPassword(u.password) : null;
  const comma = i < users.length - 1 ? "," : ";";
  const comment = `  -- [${u.role.toUpperCase()}] ${u.note}${u.password ? ` | password: ${u.password}` : ""}`;
  const row = `  (${esc(u.thaid_cid)}, ${esc(u.first_name)}, ${esc(u.last_name)}, ${esc(u.email)}, ${esc(u.username)}, ${esc(hash)}, ${esc(u.role)}, ${u.is_active})${comma}`;
  return `${comment}\n${row}`;
});

lines.push(...valueRows);

lines.push(
  "",
  "-- ตรวจสอบผลลัพธ์",
  "SELECT id, thaid_cid, first_name, last_name, email, username,",
  "       IF(password_hash IS NOT NULL, 'SET', 'NONE') AS pwd_status,",
  "       role, is_active",
  "FROM users",
  "ORDER BY id;",
);

console.log(lines.join("\n"));
