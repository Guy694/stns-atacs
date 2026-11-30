import { MONEY_INTERFACE_TYPE_TITLE } from "@/lib/acquisition-options";
import { importLabelOf } from "@/lib/asset-import-columns";
import { requiresWindowsLicense } from "@/lib/asset-policy";
import { SERIAL_PLACEHOLDERS } from "@/lib/data-quality";

/**
 * ตรวจไฟล์นำเข้าทั้งไฟล์ก่อนบันทึก (ใช้ทั้งขั้น "ตรวจสอบไฟล์" และตอนนำเข้าจริง)
 *   - ข้อมูลจำเป็นที่ขาด: แจ้งทุกช่องที่ขาดของแถวนั้นในครั้งเดียว
 *   - ข้อมูลซ้ำจากรหัส: id, เลขครุภัณฑ์, รหัสสินทรัพย์, หมายเลขเครื่อง ทั้งซ้ำกันเองในไฟล์และซ้ำกับข้อมูลในระบบ
 * ฟังก์ชันนี้ไม่แตะฐานข้อมูล ค่าที่มีในระบบส่งมาทาง context (route ค้นครั้งเดียวต่อไฟล์)
 */
export type ExistingImportAsset = {
  id: number;
  moneyInterfaceType?: string | null;
  workGroupId?: number | null;
  assetClass?: string | null;
  assetCategory?: string | null;
  deviceType?: string | null;
  windowsLicenseStatus?: string | null;
};

export type ImportCheckContext = {
  /** หน่วยบริการมีกลุ่มงานที่เปิดใช้งาน → ต้องระบุกลุ่มงาน */
  hasWorkGroups: boolean;
  /** รายการเดิมตาม id ในไฟล์ (เฉพาะที่ยังไม่ถูกลบ) */
  existingById: Map<number, ExistingImportAsset>;
  /** เลขครุภัณฑ์ที่มีในระบบ (ทุกหน่วยงาน รวมรายการที่ถูกลบ เพราะเลขยังจองอยู่) */
  dbRegistration: Map<string, { id: number; deleted: boolean }>;
  /** รหัสสินทรัพย์ที่มีในระบบ (ทุกหน่วยงาน ไม่รวมที่ถูกลบ) → id ที่ใช้ */
  dbAccounting: Map<string, number[]>;
  /** หมายเลขเครื่องในหน่วยบริการนี้ (ไม่รวมที่ถูกลบ) → id ที่ใช้ */
  dbSerial: Map<string, number[]>;
};

/** error = รูปแบบค่าไม่ถูกต้องหรือข้อจำกัดอื่น (ตรวจตอนแปลงค่าแต่ละแถว) */
export type ImportIssue = { row: number; assetName: string; missing: string[]; duplicates: string[]; error?: string };

const WORK_GROUP_LABEL = `กลุ่มงาน (${importLabelOf("work_group_id")} หรือ ${importLabelOf("work_group_name")})`;
const value = (row: Record<string, string>, key: string) => (row[key] ?? "").trim();
const isSerialPlaceholder = (serial: string) => SERIAL_PLACEHOLDERS.includes(serial.toUpperCase());

/** แถวที่ 1 คือหัวคอลัมน์ แถวข้อมูลแรกจึงเป็นแถว 2 (ตรงกับเลขแถวใน Excel) */
export function checkImportRows(rows: ReadonlyArray<Record<string, string>>, context: ImportCheckContext): ImportIssue[] {
  const keyed = (key: string, normalize: (text: string) => string = (text) => text, skip: (text: string) => boolean = () => false) => {
    const rowsByValue = new Map<string, number[]>();
    rows.forEach((row, index) => {
      const text = normalize(value(row, key));
      if (!text || skip(text)) return;
      rowsByValue.set(text, [...(rowsByValue.get(text) ?? []), index + 2]);
    });
    return rowsByValue;
  };
  const inFile = {
    id: keyed("id"),
    registration: keyed("asset_registration_no"),
    accounting: keyed("asset_accounting_code"),
    serial: keyed("serial_number", (text) => text, isSerialPlaceholder),
  };

  const issues: ImportIssue[] = [];
  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const rawId = value(row, "id");
    const id = /^\d+$/.test(rawId) ? Number(rawId) : null;
    const existing = id ? context.existingById.get(id) : undefined;
    const missing: string[] = [];
    const duplicates: string[] = [];

    if (!value(row, "asset_name")) missing.push(importLabelOf("asset_name"));
    if (!value(row, "money_interface_type") && !existing?.moneyInterfaceType) missing.push(MONEY_INTERFACE_TYPE_TITLE);
    if (context.hasWorkGroups && !value(row, "work_group_id") && !value(row, "work_group_name") && !existing?.workGroupId) missing.push(WORK_GROUP_LABEL);
    const classification = {
      assetClass: value(row, "asset_class") || existing?.assetClass || "IT",
      assetCategory: value(row, "asset_category") || existing?.assetCategory || "Hardware",
      deviceType: value(row, "device_type") || existing?.deviceType || "",
    };
    if (requiresWindowsLicense(classification) && !value(row, "windows_license_status") && !existing?.windowsLicenseStatus) missing.push(importLabelOf("windows_license_status"));

    const otherRows = (map: Map<string, number[]>, text: string) => (map.get(text) ?? []).filter((other) => other !== rowNumber);
    const fileDuplicate = (map: Map<string, number[]>, text: string, label: string) => {
      const others = otherRows(map, text);
      if (others.length) duplicates.push(`${label} ${text} ซ้ำกับแถว ${others.join(", ")} ในไฟล์`);
    };

    if (rawId) fileDuplicate(inFile.id, rawId, importLabelOf("id"));

    const registration = value(row, "asset_registration_no");
    if (registration) {
      fileDuplicate(inFile.registration, registration, importLabelOf("asset_registration_no"));
      const stored = context.dbRegistration.get(registration);
      if (stored && stored.id !== id) {
        duplicates.push(stored.deleted
          ? `${importLabelOf("asset_registration_no")} ${registration} เคยใช้กับรายการที่ถูกลบแล้ว ใช้ซ้ำไม่ได้`
          : `${importLabelOf("asset_registration_no")} ${registration} มีในระบบแล้ว`);
      }
    }

    const accounting = value(row, "asset_accounting_code");
    if (accounting) {
      fileDuplicate(inFile.accounting, accounting, importLabelOf("asset_accounting_code"));
      if ((context.dbAccounting.get(accounting) ?? []).some((owner) => owner !== id)) duplicates.push(`${importLabelOf("asset_accounting_code")} ${accounting} มีในระบบแล้ว`);
    }

    const serial = value(row, "serial_number");
    if (serial && !isSerialPlaceholder(serial)) {
      fileDuplicate(inFile.serial, serial, importLabelOf("serial_number"));
      if ((context.dbSerial.get(serial) ?? []).some((owner) => owner !== id)) duplicates.push(`${importLabelOf("serial_number")} ${serial} มีในหน่วยบริการนี้แล้ว`);
    }

    if (missing.length || duplicates.length) issues.push({ row: rowNumber, assetName: value(row, "asset_name"), missing, duplicates });
  });
  return issues;
}

export function describeImportIssue(issue: ImportIssue) {
  return [
    issue.missing.length ? `ข้อมูลจำเป็นไม่ครบ: ${issue.missing.join(", ")}` : "",
    issue.duplicates.length ? `ข้อมูลซ้ำ: ${issue.duplicates.join(" · ")}` : "",
  ].filter(Boolean).join(" | ");
}
