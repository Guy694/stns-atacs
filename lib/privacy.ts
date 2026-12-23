// ข้อมูลส่วนบุคคลที่ส่งไปฝั่งเบราว์เซอร์ต้องน้อยที่สุด: props ของ client component ถูกฝังใน HTML/RSC ทุกหน้า
// (ไม่ใช่แค่ที่แสดงบนจอ) จึงต้องคัดเฉพาะช่องที่ใช้จริงก่อนส่ง

/** เลขบัตรประชาชนแบบปิดบัง แสดงเฉพาะ 3 หลักท้าย เช่น x-xxxx-xxxxx-12-3 */
export function maskThaiCid(cid: string | null | undefined): string | null {
  const digits = (cid ?? "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length !== 13) return "x-xxxx-xxxxx-xx-x";
  return `x-xxxx-xxxxx-${digits.slice(10, 12)}-${digits.slice(12)}`;
}

type NavSource = {
  fullName: string;
  role: "admin" | "officer" | "viewer";
  facilityId?: number | null;
  managedAssetFacilityIds?: number[];
};

/** ผู้ใช้สำหรับเมนู/แถบล่าง (client) — ห้ามใช้ { ...user } เพราะจะติดเลขบัตร อีเมล ฯลฯ ไปด้วย */
export function pickNavUser(user: NavSource, facilityTypecode: string | null | undefined) {
  return {
    fullName: user.fullName,
    role: user.role,
    facilityId: user.facilityId ?? null,
    facilityTypecode: facilityTypecode ?? null,
    managedAssetFacilityIds: [...(user.managedAssetFacilityIds ?? [])],
  };
}
