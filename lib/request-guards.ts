/**
 * กันคำขอข้ามไซต์ (CSRF) สำหรับ route handler ที่เปลี่ยนข้อมูลโดยอาศัย cookie
 * (server action ของ Next.js ตรวจ Origin ให้อยู่แล้ว แต่ route handler ไม่ได้ตรวจ)
 * - sec-fetch-site: รับ same-origin และ none (ผู้ใช้เปิด URL เอง) — ปฏิเสธ same-site เพราะแอปอื่นบนโดเมน
 *   เดียวกัน (stn.moph.go.th/…) ส่ง cookie SameSite=Lax มาได้
 * - เบราว์เซอร์เก่าที่ไม่มี sec-fetch-site: เทียบ Origin กับ Host
 * - ไม่มีทั้งสองอย่าง (สคริปต์/curl ไม่มี cookie ของผู้ใช้) ให้ด่านตรวจสิทธิ์ตามปกติจัดการ
 */
export function isCrossSiteRequest(headers: Headers) {
  const site = headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (site) return site !== "same-origin" && site !== "none";
  const origin = headers.get("origin")?.trim();
  if (!origin) return false;
  if (origin === "null") return true;
  const host = (headers.get("x-forwarded-host")?.split(",")[0] ?? headers.get("host") ?? "").trim().toLowerCase();
  try {
    return !host || new URL(origin).host.toLowerCase() !== host;
  } catch {
    return true;
  }
}
