import { parseMoney } from "@/lib/money";
import { validateAssetDetails, type AssetExtensions } from "@/lib/asset-details";
import type { AssetInput } from "@/lib/assets";
import { isItAsset, parseAssetClass, requiresWindowsLicense } from "@/lib/asset-policy";
import { ASSET_ACCOUNTING_CODE_MAX, ASSET_CODE_PREFIX_MAX } from "@/lib/asset-number";
import { isTerminalAssetStatus, OPERATIONAL_ASSET_STATUSES } from "@/lib/asset-status";
import { MONEY_INTERFACE_TYPE_TITLE, parseAcquisitionMethod, parseMoneyInterfaceType, parseFundingSource, UNIT_NAME_MAX, VENDOR_NAME_MAX } from "@/lib/acquisition-options";
import { WINDOWS_LICENSE_STATUS_VALUES, type WindowsLicenseStatus } from "@/lib/windows-license";
import { todayBangkok } from "@/lib/local-date";

export type AssetFields = Record<string, string | undefined>;
export type ExistingAssetFields = Partial<Omit<AssetInput, "rowNo">> & { extensions?: AssetExtensions };

const IT_FIELDS = ["deviceType", "assetGroup", "operatingSystem", "operatingSystemVersion", "privateIp", "publicIp"] as const;
const COMMON_TEXT_FIELDS = ["usageDescription", "ownerName", "locationDetail", "manufacturerBrand", "manufacturerModel", "manufacturerSpecification", "serialNumber", "purchaseOrderNo"] as const;
const DATE_FIELDS = ["purchaseDate", "maintenanceStartDate", "maintenanceEndDate", "installedAt", "warrantyEndDate"] as const;
const DATE_LABELS: Record<(typeof DATE_FIELDS)[number], string> = {
  purchaseDate: "วันที่ได้มา",
  maintenanceStartDate: "วันเริ่ม MA",
  maintenanceEndDate: "วันสิ้นสุด MA",
  installedAt: "วันที่ติดตั้ง/เริ่มใช้งาน",
  warrantyEndDate: "วันสิ้นสุดการรับประกัน",
};

/** ขนาดสูงสุดตามคอลัมน์ใน information_assets (VARCHAR/TEXT) ตรวจก่อนบันทึกเพื่อให้ขั้นตรวจสอบไฟล์แจ้งได้ตรงช่อง */
export const ASSET_TEXT_LIMITS = {
  assetName: { label: "ชื่อครุภัณฑ์", max: 255 },
  assetRegistrationNo: { label: "เลขครุภัณฑ์", max: 100 },
  usageDescription: { label: "ลักษณะการใช้งาน", max: 10000 },
  ownerName: { label: "ผู้รับผิดชอบ", max: 255 },
  locationDetail: { label: "ที่ตั้ง", max: 255 },
  manufacturerBrand: { label: "ยี่ห้อ", max: 255 },
  manufacturerModel: { label: "รุ่น", max: 255 },
  manufacturerSpecification: { label: "คุณลักษณะ", max: 10000 },
  serialNumber: { label: "หมายเลขเครื่อง", max: 255 },
  purchaseOrderNo: { label: "เลขที่สัญญา/ใบสั่งซื้อ", max: 100 },
  assetGroup: { label: "กลุ่มย่อยเดิม", max: 100 },
  deviceType: { label: "ประเภทอุปกรณ์", max: 100 },
  operatingSystem: { label: "ระบบปฏิบัติการ", max: 255 },
  operatingSystemVersion: { label: "รุ่นระบบปฏิบัติการ", max: 255 },
  privateIp: { label: "IP ภายใน", max: 45 },
  publicIp: { label: "IP สาธารณะ", max: 45 },
} as const;

/** DECIMAL(15,2) */
export const PURCHASE_PRICE_MAX = 9_999_999_999_999.99;

function checkTextLimits(fields: AssetFields) {
  for (const [key, limit] of Object.entries(ASSET_TEXT_LIMITS)) {
    const value = fields[key];
    if (value !== undefined && value.trim().length > limit.max) throw new Error(`${limit.label}ต้องไม่เกิน ${limit.max.toLocaleString("en-US")} ตัวอักษร`);
  }
}

/** Forms send empty strings to clear fields. CSV adapters omit blank cells to preserve existing data. */
export function parseAssetFields(fields: AssetFields, existing?: ExistingAssetFields): Omit<AssetInput, "surveyId"> {
  const assetClass = parseAssetClass(fields.assetClass, existing?.assetClass);
  const isIt = isItAsset({ assetClass });
  const assetName = fields.assetName?.trim() ?? existing?.assetName ?? "";
  if (!assetName) throw new Error("กรุณาระบุชื่อครุภัณฑ์");
  checkTextLimits(fields);
  let assetCategory = existing?.assetCategory ?? "Hardware";
  if (isIt) {
    if (fields.assetCategory !== undefined && !["Hardware", "Software"].includes(fields.assetCategory)) {
      throw new Error("หมวดคอมพิวเตอร์ต้องเป็น Hardware หรือ Software");
    }
    assetCategory = (fields.assetCategory as typeof assetCategory | undefined) ?? assetCategory;
  } else {
    // The old enum remains intact; Hardware is only a storage compatibility value.
    assetCategory = "Hardware";
  }
  const result: Omit<AssetInput, "surveyId"> = {
    assetName,
    assetClass,
    assetCategory,
    assetRegistrationNo: fields.assetRegistrationNo === undefined
      ? existing?.assetRegistrationNo ?? null : fields.assetRegistrationNo || null,
  };
  for (const key of COMMON_TEXT_FIELDS) if (fields[key] !== undefined) result[key] = fields[key];
  if (fields.assetCodePrefix !== undefined) {
    const prefix = fields.assetCodePrefix.trim();
    if (prefix.length > ASSET_CODE_PREFIX_MAX) throw new Error(`รหัสหน่วยงานของเลขครุภัณฑ์ต้องไม่เกิน ${ASSET_CODE_PREFIX_MAX} ตัวอักษร`);
    result.assetCodePrefix = prefix;
  }
  if (fields.assetAccountingCode !== undefined) {
    const code = fields.assetAccountingCode.trim();
    if (code.length > ASSET_ACCOUNTING_CODE_MAX) throw new Error(`รหัสสินทรัพย์ต้องไม่เกิน ${ASSET_ACCOUNTING_CODE_MAX} ตัวอักษร`);
    result.assetAccountingCode = code;
  }
  if (fields.fundingSource !== undefined) result.fundingSource = parseFundingSource(fields.fundingSource);
  if (fields.acquisitionMethod !== undefined) result.acquisitionMethod = parseAcquisitionMethod(fields.acquisitionMethod);
  if (fields.moneyInterfaceType !== undefined) result.moneyInterfaceType = parseMoneyInterfaceType(fields.moneyInterfaceType);
  // ช่องแยกจากแหล่งเงิน จำเป็นทุกรายการ: รายการใหม่ต้องเลือก รายการเดิมที่ยังว่างต้องเลือกเมื่อถูกแก้ไข
  const moneyType = result.moneyInterfaceType !== undefined ? result.moneyInterfaceType : existing?.moneyInterfaceType;
  if (!moneyType) throw new Error(`กรุณาเลือก${MONEY_INTERFACE_TYPE_TITLE} (Interface หรือ Non-Interface)`);
  if (fields.vendorName !== undefined) {
    const vendor = fields.vendorName.trim();
    if (vendor.length > VENDOR_NAME_MAX) throw new Error(`ชื่อผู้ขาย/ผู้รับจ้างต้องไม่เกิน ${VENDOR_NAME_MAX} ตัวอักษร`);
    result.vendorName = vendor;
  }
  if (fields.unitName !== undefined) {
    const unit = fields.unitName.trim();
    if (unit.length > UNIT_NAME_MAX) throw new Error(`หน่วยนับต้องไม่เกิน ${UNIT_NAME_MAX} ตัวอักษร`);
    result.unitName = unit;
  }
  // Hidden IT fields are never cleared or overwritten while editing a non-IT record.
  if (isIt) for (const key of IT_FIELDS) if (fields[key] !== undefined) result[key] = fields[key];

  const deviceType = result.deviceType ?? existing?.deviceType;
  const license = fields.windowsLicenseStatus ?? existing?.windowsLicenseStatus;
  if (isIt && fields.windowsLicenseStatus && !WINDOWS_LICENSE_STATUS_VALUES.includes(fields.windowsLicenseStatus as WindowsLicenseStatus)) {
    throw new Error("สถานะลิขสิทธิ์ Windows ต้องเป็น Genuine หรือ Pirated");
  }
  if (requiresWindowsLicense({ assetClass, assetCategory, deviceType }) && !license) {
    throw new Error("ครุภัณฑ์คอมพิวเตอร์ต้องระบุสถานะลิขสิทธิ์ Windows เป็น Genuine หรือ Pirated");
  }
  if (isIt && fields.windowsLicenseStatus !== undefined) result.windowsLicenseStatus = (fields.windowsLicenseStatus || null) as WindowsLicenseStatus | null;

  if (isIt && result.publicIp && !/^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/.test(result.publicIp)) {
    throw new Error("Public IP ไม่ถูกต้อง");
  }
  if (fields.purchasePrice !== undefined) {
    // Normalise "145,000.01", "฿24,000", Thai digits etc. to a real number before it reaches the database.
    if (fields.purchasePrice.trim() === "") result.purchasePrice = null;
    else {
      const price = parseMoney(fields.purchasePrice);
      if (price === null) throw new Error("ราคาที่ได้มาต้องเป็นตัวเลขที่ไม่ติดลบ");
      if (price > PURCHASE_PRICE_MAX) throw new Error("ราคาที่ได้มาต้องไม่เกิน 9,999,999,999,999.99 บาท");
      result.purchasePrice = price;
    }
  }
  for (const key of DATE_FIELDS) {
    const value = fields[key];
    if (value === undefined) continue;
    if (value) {
      const date = new Date(`${value}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        throw new Error(`${DATE_LABELS[key]}ต้องเป็นวันที่จริงในรูปแบบ YYYY-MM-DD (ค.ศ.)`);
      }
    }
    result[key] = value;
  }
  if (result.purchaseDate && result.purchaseDate > todayBangkok()) throw new Error("วันที่ได้มาห้ามเกินวันที่ปัจจุบัน");
  const start = result.maintenanceStartDate ?? existing?.maintenanceStartDate;
  const end = result.maintenanceEndDate ?? existing?.maintenanceEndDate;
  if (start && end && end < start) throw new Error("วันสิ้นสุดสัญญาต้องไม่ก่อนวันเริ่มสัญญา");
  if (fields.currentStatus !== undefined) {
    const priorStatus = existing?.currentStatus;
    if (isTerminalAssetStatus(priorStatus)) {
      // Disposed/Lost are set only by an approved request and cannot be reverted by a form or import.
      if (fields.currentStatus && fields.currentStatus !== priorStatus) throw new Error("ทรัพย์สินที่จำหน่ายหรือสูญหายแล้วเปลี่ยนสถานะผ่านการแก้ไขข้อมูลไม่ได้");
    } else {
      if (!(OPERATIONAL_ASSET_STATUSES as readonly string[]).includes(fields.currentStatus)) {
        throw new Error(isTerminalAssetStatus(fields.currentStatus) ? "สถานะจำหน่าย/สูญหายต้องบันทึกผ่านคำขอจำหน่ายที่ได้รับอนุมัติ" : "สถานะทรัพย์สินไม่ถูกต้อง");
      }
      result.currentStatus = fields.currentStatus;
    }
  } else if (!existing) result.currentStatus = "Active";
  if (fields.usefulLifeYears !== undefined) {
    const raw = fields.usefulLifeYears.trim();
    result.usefulLifeYears = raw === "" ? null : Number(raw);
    if (result.usefulLifeYears !== null && (!Number.isInteger(result.usefulLifeYears) || result.usefulLifeYears < 1 || result.usefulLifeYears > 100)) {
      throw new Error("อายุการใช้งานต้องเป็นจำนวนเต็ม 1–100 ปี");
    }
  }
  if (fields.subtypeId !== undefined) {
    result.subtypeId = fields.subtypeId === "" ? null : Number(fields.subtypeId);
    if (isIt || (result.subtypeId !== null && (!Number.isSafeInteger(result.subtypeId) || result.subtypeId <= 0))) throw new Error("ประเภทย่อยไม่ถูกต้อง");
  }
  const detailPatch: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (!key.startsWith("detail_") || value === undefined) continue;
    detailPatch[key.slice(7)] = value;
  }
  if (Object.keys(detailPatch).length) {
    validateAssetDetails(assetClass, detailPatch);
    const prior = existing?.extensions?.[assetClass]?.details ?? {};
    validateAssetDetails(assetClass, { ...prior, ...detailPatch });
    result.details = detailPatch;
  }
  return result;
}
