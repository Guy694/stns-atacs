/**
 * ตำแหน่งการ์ดแนะนำการใช้งาน (แบบ stn-pc-qas): ไฮไลต์เป้าหมายบนพื้นมืด แล้ววางการ์ดใต้/เหนือเป้าหมาย
 * ฟังก์ชันล้วน ใช้ทดสอบได้โดยไม่ต้องมีเบราว์เซอร์
 */
export type TourRect = { top: number; left: number; width: number; height: number; bottom: number };
export type TourCardStyle = { left?: number; right?: number; top?: number; bottom?: number; width?: number };

const PAD = 8;
const CARD_W = 380;
const CARD_H = 260;
const MOBILE_MAX = 640;

export function tourCardPlacement(rect: TourRect | null, vw: number, vh: number): TourCardStyle {
  const width = Math.min(CARD_W, vw - 24);
  if (vw < MOBILE_MAX) {
    // มือถือ: การ์ดเต็มความกว้าง ติดขอบล่าง หรือขอบบนเมื่อเป้าหมายอยู่ครึ่งล่างของจอ
    return rect && rect.top + rect.height / 2 > vh * 0.55 ? { left: 12, right: 12, top: 12 } : { left: 12, right: 12, bottom: 12 };
  }
  if (!rect) return { left: (vw - width) / 2, top: Math.max(24, vh / 2 - 140), width };
  const left = Math.min(Math.max(12, rect.left), vw - width - 12);
  if (vh - rect.bottom - PAD > CARD_H) return { left, top: rect.bottom + PAD + 10, width };
  if (rect.top - PAD > CARD_H) return { left, bottom: vh - rect.top + PAD + 10, width };
  return { right: 24, bottom: 24, width };
}

/** กรอบไฮไลต์รอบเป้าหมาย ไม่เกินขอบจอ (เป้าหมายที่สูงกว่าจอ) */
export function tourSpotlight(rect: TourRect | null, vw: number, vh: number) {
  if (!rect) return null;
  const top = Math.max(rect.top - PAD, 4);
  const left = Math.max(rect.left - PAD, 4);
  return {
    top,
    left,
    width: Math.min(rect.width + PAD * 2, vw - left - 4),
    height: Math.min(rect.bottom + PAD, vh - 4) - top,
  };
}

export function tourButtonLabels(index: number, total: number) {
  const last = index >= total - 1;
  return {
    secondary: index === 0 ? "ข้าม" : "ย้อนกลับ",
    primary: last ? "เริ่มใช้งาน" : index === 0 ? "เริ่มแนะนำ" : "ถัดไป",
  };
}
