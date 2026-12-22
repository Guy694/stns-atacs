import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { REPORT_VIEW_GROUPS, REPORT_OUTPUT_LABELS, reportInfo } = loadTs("app/(main)/reports/_components/report-views.ts");

const views = REPORT_VIEW_GROUPS.flatMap((group) => [...group.views]);

test("ทุกรายงานมีชื่อเต็ม คำอธิบายว่าใช้ทำอะไร ช่วงข้อมูล และรูปแบบไฟล์", () => {
  assert.equal(views.length, 12);
  assert.equal(new Set(views.map((view) => view.key)).size, views.length, "key ไม่ซ้ำ");
  assert.equal(new Set(views.map((view) => view.title)).size, views.length, "ชื่อรายงานไม่ซ้ำ");
  for (const view of views) {
    assert.ok(view.title.startsWith("รายงาน") || view.title.startsWith("งบ") || view.title.startsWith("แผน") || view.title.startsWith("ทะเบียน"), view.title);
    assert.ok(view.description.length >= 20, `${view.key}: คำอธิบายสั้นเกินไป`);
    assert.ok(view.period, `${view.key}: ไม่มีช่วงข้อมูล`);
    for (const output of view.outputs) assert.ok(REPORT_OUTPUT_LABELS[output], `${view.key}: ไม่รู้จักรูปแบบ ${output}`);
  }
});

test("รายงานที่ส่งการเงินบอกชัดว่าได้ไฟล์อะไร", () => {
  const monthly = reportInfo("monthly");
  assert.match(monthly.title, /ประจำเดือน/);
  assert.deepEqual([...monthly.outputs], ["xlsx", "pdf"]);
  assert.match(monthly.description, /Interface/);
  assert.deepEqual([...reportInfo("valuation").outputs], ["pdf", "csv"]);
  assert.deepEqual([...reportInfo("depreciation").outputs], ["csv"]);
  assert.deepEqual([...reportInfo("replacement").outputs], ["xlsx"]);
  assert.equal(reportInfo("summary").outputs.length, 0, "ดูบนหน้าจอ");
  assert.equal(reportInfo("nope"), null);
});

test("กลุ่มรายงานเรียงตามการใช้งาน: การเงินก่อน", () => {
  assert.deepEqual([...REPORT_VIEW_GROUPS.map((group) => group.label)], ["รายงานการเงิน / ส่งงานบัญชี", "รายงานบริหารครุภัณฑ์", "รายงานภาพรวม", "รายงานงานซ่อม โอนย้าย จำหน่าย"]);
});
