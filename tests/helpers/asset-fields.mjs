/**
 * ประเภทการนำเข้าข้อมูลเงิน (moneyInterfaceType) จำเป็นทุกรายการ — เทสต์ที่ไม่ได้ทดสอบช่องนี้ใช้ wrapper นี้
 * เพื่อเติมค่าให้ (รายการใหม่เติมใน fields, รายการเดิมเติมในค่าที่บันทึกไว้) การตรวจช่องนี้อยู่ใน money-interface-type.test.mjs
 */
export function withMoneyType(parseAssetFields) {
  return (fields, existing) => existing
    ? parseAssetFields(fields, { moneyInterfaceType: "Interface", ...existing })
    : parseAssetFields({ moneyInterfaceType: "Interface", ...fields });
}
