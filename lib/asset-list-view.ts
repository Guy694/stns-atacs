/**
 * กติกาการแสดงผลของตารางรายการทรัพย์สิน (หน้า /assets และหน้าหน่วยงาน)
 * แยกเป็นฟังก์ชันล้วนเพื่อทดสอบได้ และให้ทั้งสองหน้าใช้กติกาเดียวกัน
 */
type TypeDetailInput = { assetClass: string; deviceType?: string | null; assetGroup?: string | null };

/** บรรทัดรองใต้ป้ายประเภท: IT = ชนิดอุปกรณ์ (หรือ Hardware/Software), ประเภทอื่น = ชนิดที่ระบุไว้ หรือว่าง */
export function assetTypeDetail(asset: TypeDetailInput) {
  const deviceType = asset.deviceType?.trim() ?? "";
  if (asset.assetClass === "IT") return deviceType || asset.assetGroup?.trim() || "";
  return deviceType;
}

type ColumnInput = {
  privateIp?: string | null;
  maintenanceEndDate?: string | null;
  purchasePrice?: number | null;
  moneyInterfaceType?: string | null;
};

/** คอลัมน์ที่ว่างทั้งหน้า (IP, MA หมด) ไม่ต้องแสดง; ราคาและประเภทเงินแสดงเสมอเพราะต้องใช้ตรวจความครบ */
export function assetListColumns(rows: readonly ColumnInput[], options: { canViewIp: boolean }) {
  return {
    ip: options.canViewIp && rows.some((row) => Boolean(row.privateIp?.trim())),
    ma: rows.some((row) => Boolean(row.maintenanceEndDate)),
    price: true,
    money: true,
  };
}

export function moneyTypeLabel(value: string | null | undefined) {
  if (value === "Interface") return "Interface";
  if (value === "NonInterface") return "Non-Interface";
  return "ยังไม่ระบุ";
}
