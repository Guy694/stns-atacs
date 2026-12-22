import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { tourCardPlacement, tourSpotlight, tourButtonLabels } = loadTs("lib/help/tour-placement.ts");

const rect = (top, left, width, height) => ({ top, left, width, height, bottom: top + height, right: left + width });

test("การ์ดอยู่ใต้เป้าหมายเมื่อมีที่ว่าง ไม่เช่นนั้นอยู่เหนือ หรือมุมขวาล่าง", () => {
  assert.deepEqual({ ...tourCardPlacement(rect(100, 300, 400, 40), 1440, 900) }, { left: 300, top: 158, width: 380 });
  assert.deepEqual({ ...tourCardPlacement(rect(700, 300, 400, 40), 1440, 900) }, { left: 300, bottom: 218, width: 380 });
  assert.deepEqual({ ...tourCardPlacement(rect(20, 300, 400, 860), 1440, 900) }, { right: 24, bottom: 24, width: 380 });
  // ชิดขอบขวา: ไม่ล้นจอ
  assert.equal(tourCardPlacement(rect(100, 1300, 100, 40), 1440, 900).left, 1440 - 380 - 12);
});

test("ไม่มีเป้าหมาย = กลางจอ; มือถือ = ติดขอบล่าง หรือขอบบนเมื่อเป้าหมายอยู่ครึ่งล่าง", () => {
  assert.deepEqual({ ...tourCardPlacement(null, 1440, 900) }, { left: 530, top: 310, width: 380 });
  assert.deepEqual({ ...tourCardPlacement(rect(100, 10, 300, 40), 390, 844) }, { left: 12, right: 12, bottom: 12 });
  assert.deepEqual({ ...tourCardPlacement(rect(600, 10, 300, 40), 390, 844) }, { left: 12, right: 12, top: 12 });
  assert.deepEqual({ ...tourCardPlacement(null, 390, 844) }, { left: 12, right: 12, bottom: 12 });
});

test("กรอบไฮไลต์เว้นขอบ 8px และไม่เกินจอ", () => {
  assert.deepEqual({ ...tourSpotlight(rect(100, 300, 400, 40), 1440, 900) }, { top: 92, left: 292, width: 416, height: 56 });
  assert.deepEqual({ ...tourSpotlight(rect(-50, 0, 2000, 2000), 1440, 900) }, { top: 4, left: 4, width: 1432, height: 892 });
  assert.equal(tourSpotlight(null, 1440, 900), null);
});

test("ปุ่มเหมือน stn-pc-qas: ข้าม/เริ่มแนะนำ, ย้อนกลับ/ถัดไป, เริ่มใช้งาน", () => {
  assert.deepEqual({ ...tourButtonLabels(0, 5) }, { secondary: "ข้าม", primary: "เริ่มแนะนำ" });
  assert.deepEqual({ ...tourButtonLabels(2, 5) }, { secondary: "ย้อนกลับ", primary: "ถัดไป" });
  assert.deepEqual({ ...tourButtonLabels(4, 5) }, { secondary: "ย้อนกลับ", primary: "เริ่มใช้งาน" });
  assert.deepEqual({ ...tourButtonLabels(0, 1) }, { secondary: "ข้าม", primary: "เริ่มใช้งาน" });
});
