import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");

function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === "node_modules" ? [] : sources(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

test("S4: ทุก cookie ของ ATACS ใช้ COOKIE_PATH (เฉพาะ /stns-atacs) ไม่ส่งไปแอปอื่นบนโดเมนเดียวกัน", () => {
  const files = [...sources(path.join(root, "app")), ...sources(path.join(root, "lib"))];
  const offenders = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    if (/path:\s*["']\/["']/.test(text)) offenders.push(`${path.relative(root, file)}: path "/"`);
    if (/cookies\.delete\(\s*[A-Z_"']/.test(text) || /cookieStore\.delete\(\s*[A-Z_"']/.test(text)) offenders.push(`${path.relative(root, file)}: delete without path`);
    if (/cookies\.set\(|cookieStore\.set\(/.test(text) && !text.includes("COOKIE_PATH")) offenders.push(`${path.relative(root, file)}: set without COOKIE_PATH`);
  }
  assert.deepEqual(offenders, []);
  assert.match(readFileSync(path.join(root, "lib/base-path.ts"), "utf8"), /export const COOKIE_PATH = APP_BASE_PATH \|\| "\/"/);
});
