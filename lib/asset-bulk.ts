// E1: แก้ไขครุภัณฑ์หลายรายการพร้อมกัน (ประเภทการนำเข้าข้อมูลเงิน / แหล่งเงิน / วิธีการได้มา)
// E2: ลิงก์ไฟล์ "เติมข้อมูลที่ขาด" (ส่งออกเฉพาะรายการที่ขาดข้อมูลหัวข้อหนึ่ง แก้ใน Excel แล้วนำเข้ากลับ)
// ฟังก์ชันล้วน ใช้ทั้ง server action และเทสต์
import { ACQUISITION_METHODS, FUNDING_SOURCES, MONEY_INTERFACE_TYPES, MONEY_INTERFACE_TYPE_TITLE } from "@/lib/acquisition-options";

export const BULK_ASSET_LIMIT = 500;

type FormLike = { getAll(name: string): unknown[]; get(name: string): unknown };

type Option = { readonly value: string; readonly label: string };

export const BULK_ASSET_FIELDS = [
  { name: "moneyInterfaceType", column: "money_interface_type", title: MONEY_INTERFACE_TYPE_TITLE, options: MONEY_INTERFACE_TYPES as readonly Option[] },
  { name: "fundingSource", column: "funding_source", title: "แหล่งเงิน", options: FUNDING_SOURCES as readonly Option[] },
  { name: "acquisitionMethod", column: "acquisition_method", title: "วิธีการได้มา", options: ACQUISITION_METHODS as readonly Option[] },
] as const;

export type BulkAssetPatch = Partial<Record<(typeof BULK_ASSET_FIELDS)[number]["column"], string>>;

export type BulkAssetParse =
  | { error: string; ids?: undefined; patch?: undefined; labels?: undefined }
  | { error?: undefined; ids: number[]; patch: BulkAssetPatch; labels: string[] };

export function parseBulkAssetPatch(form: FormLike): BulkAssetParse {
  const rawIds = form.getAll("assetIds").map((value) => String(value).trim()).filter(Boolean);
  if (rawIds.length === 0) return { error: "กรุณาเลือกครุภัณฑ์อย่างน้อย 1 รายการ" };
  const ids: number[] = [];
  for (const raw of rawIds) {
    const id = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id <= 0) return { error: "รายการที่เลือกไม่ถูกต้อง" };
    if (!ids.includes(id)) ids.push(id);
  }
  if (ids.length > BULK_ASSET_LIMIT) return { error: `แก้ไขพร้อมกันได้ไม่เกิน ${BULK_ASSET_LIMIT} รายการต่อครั้ง` };

  const patch: BulkAssetPatch = {};
  const labels: string[] = [];
  for (const field of BULK_ASSET_FIELDS) {
    const value = String(form.get(field.name) ?? "").trim();
    if (!value) continue;
    const option = field.options.find((item) => item.value === value);
    if (!option) return { error: `${field.title}ไม่ถูกต้อง` };
    patch[field.column] = option.value;
    labels.push(`${field.title} = ${option.label}`);
  }
  if (labels.length === 0) return { error: "กรุณาเลือกข้อมูลที่จะเปลี่ยนอย่างน้อย 1 ช่อง" };
  return { ids, patch, labels };
}

/** ลิงก์ส่งออกเฉพาะรายการที่ขาด `checkKey` (คีย์จาก QUALITY_CHECKS) ในขอบเขตที่เลือก */
export function missingFillHref(checkKey: string, scope: { facilityId?: number | null; district?: string | null }) {
  const query = new URLSearchParams({ missing: checkKey });
  if (scope.facilityId) query.set("facilityId", String(scope.facilityId));
  if (scope.district) query.set("district", scope.district);
  return `/api/export/assets/?${query}`;
}
