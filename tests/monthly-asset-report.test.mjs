import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const report = loadTs("lib/monthly-asset-report.ts");
const valuation = loadTs("lib/asset-valuation.ts");
const sheet = loadTs("lib/monthly-asset-report-sheet.ts");
const { writeWorkbook } = loadTs("lib/xlsx-writer.ts");

const base = { facilityId: 1, facilityName: "สสจ.สตูล", currentStatus: "Active", assetClass: "Office", assetCodePrefix: "สสจ.", unitName: "เครื่อง" };
const air = { ...base, id: 1, assetName: "เครื่องปรับอากาศ", assetRegistrationNo: "4100-000-000", assetAccountingCode: "110011100", purchasePrice: 26000, purchaseDate: "2026-01-10", moneyInterfaceType: "NonInterface" };
const pc = { ...base, id: 2, assetName: "คอมพิวเตอร์", assetClass: "IT", assetCategory: "Hardware", purchasePrice: 30000, purchaseDate: "2025-11-15", moneyInterfaceType: "Interface" };
const car = { ...base, id: 3, assetName: "รถยนต์", assetClass: "Vehicle", purchasePrice: 900000, purchaseDate: "2024-10-01", moneyInterfaceType: "Interface" };
const cheap = { ...base, id: 4, assetName: "เก้าอี้", purchasePrice: 2500, purchaseDate: "2026-01-01", moneyInterfaceType: "Interface" };
const noDate = { ...base, id: 5, assetName: "ตู้", purchasePrice: 15000, moneyInterfaceType: "Interface" };
const disposed = { ...base, id: 6, assetName: "เครื่องเก่า", purchasePrice: 20000, purchaseDate: "2024-01-01", currentStatus: "Disposed", disposedOn: "2026-08-01", moneyInterfaceType: "Interface" };
const later = { ...base, id: 7, assetName: "ซื้อหลังเดือนรายงาน", purchasePrice: 50000, purchaseDate: "2026-11-05", moneyInterfaceType: "Interface" };
const untyped = { ...base, id: 8, assetName: "ยังไม่ระบุประเภทเงิน", purchasePrice: 12000, purchaseDate: "2025-12-01" };
const ALL = [air, pc, car, cheap, noDate, disposed, later, untyped];

const OCT_2569 = { year: 2026, month: 10, today: "2026-11-30" };

test("ช่วงรายงานรายเดือน ชื่อเดือนแบบไทย และปีงบประมาณ", () => {
  const { period } = report.buildMonthlyAssetReport([], OCT_2569);
  assert.equal(period.start, "2026-10-01");
  assert.equal(period.end, "2026-10-31");
  assert.equal(period.monthLabel, "ต.ค. 69");
  assert.equal(period.fullLabel, "ตุลาคม 2569");
  assert.equal(period.fiscalYear, 2570);
  assert.equal(period.fiscalYearStart, "2026-10-01");
  assert.equal(report.buildMonthlyAssetReport([], { year: 2027, month: 2, today: "2027-03-01" }).period.end, "2027-02-28");
  assert.throws(() => report.buildMonthlyAssetReport([], { year: 2026, month: 12, today: "2026-11-30" }), /เดือนที่ยังไม่ถึง/);
  assert.throws(() => report.buildMonthlyAssetReport([], { year: 2026, month: 13, today: "2026-11-30" }), /เดือน/);
});

test("รายละเอียดแต่ละรายการตามโครงสร้างไฟล์: ยกมา + ประจำเดือน = ยกไป และมูลค่าสุทธิ = มูลค่ารวม − ยกไป", () => {
  const { items, excluded } = report.buildMonthlyAssetReport(ALL, OCT_2569);
  assert.deepEqual([...items.map((item) => item.id)], [3, 2, 8, 1], "เรียงตามวันที่ได้มา และไม่รวมรายการที่ไม่คิดค่าเสื่อม/จำหน่ายแล้ว/ได้มาหลังเดือนรายงาน");
  const row = items.find((item) => item.id === 1);
  assert.equal(row.assetNumber, "สสจ.4100-000-000");
  assert.equal(row.accountingCode, "110011100");
  assert.equal(row.units, 1);
  assert.equal(row.unitPrice, 26000);
  assert.equal(row.total, 26000);
  assert.equal(row.lifeYears, 3);
  assert.equal(row.moneyTypeLabel, "Non-Interface");
  const expectedBefore = valuation.accumulatedDepreciation(26000, "2026-01-10", 3, "2026-09-30", 33);
  const expectedAfter = valuation.accumulatedDepreciation(26000, "2026-01-10", 3, "2026-10-31", 33);
  assert.equal(row.broughtForward, expectedBefore);
  assert.equal(row.carriedForward, expectedAfter);
  assert.ok(row.monthDepreciation > 0);
  for (const item of items) {
    assert.equal(Math.round((item.broughtForward + item.monthDepreciation) * 100) / 100, item.carriedForward, `${item.id}`);
    assert.equal(Math.round((item.total - item.carriedForward) * 100) / 100, item.netValue, `${item.id}`);
  }
  assert.equal(items.find((item) => item.id === 8).moneyTypeLabel, "ยังไม่ระบุ");
  assert.equal(excluded.belowThreshold, 1);
  assert.equal(excluded.missingData, 1);
  assert.equal(excluded.disposed, 1);
  assert.equal(excluded.notYetAcquired, 1);
});

test("สรุปรวมแยกประเภทครบ 20 ประเภทตามตาราง พร้อมแถวจำนวนเงินรวม", () => {
  const { summary, totals, items } = report.buildMonthlyAssetReport(ALL, OCT_2569);
  assert.equal(summary.length, 20);
  assert.equal(summary[0].label, "อาคารถาวร");
  assert.equal(summary[2].label, "ครุภัณฑ์สำนักงาน");
  const office = summary.find((row) => row.categoryId === 3);
  const officeItems = items.filter((item) => item.categoryId === 3);
  assert.equal(office.count, officeItems.length);
  assert.equal(office.cost, officeItems.reduce((sum, item) => sum + item.total, 0));
  assert.equal(summary.find((row) => row.categoryId === 9).cost, 0, "ประเภทที่ไม่มีรายการแสดงเป็น 0");
  // ค่าเสื่อมราคาประจำปี = ค่าเสื่อมตั้งแต่ 1 ต.ค. ถึงสิ้นเดือนที่เลือก
  const yearToDate = (asset, years, rate) => Math.round((valuation.accumulatedDepreciation(asset.purchasePrice, asset.purchaseDate, years, "2026-10-31", rate) - valuation.accumulatedDepreciation(asset.purchasePrice, asset.purchaseDate, years, "2026-09-30", rate)) * 100) / 100;
  assert.equal(summary.find((row) => row.categoryId === 4).yearToDateDepreciation, yearToDate(car, 5, 20));
  for (const key of ["cost", "yearToDateDepreciation", "carriedForward", "netValue"]) {
    assert.equal(totals[key], Math.round(summary.reduce((sum, row) => sum + row[key], 0) * 100) / 100, key);
  }
  assert.equal(totals.carriedForward, Math.round(items.reduce((sum, item) => sum + item.carriedForward, 0) * 100) / 100);
});

test("กรองตามประเภทการนำเข้าข้อมูลเงิน", () => {
  const ids = (moneyType) => [...report.buildMonthlyAssetReport(ALL, { ...OCT_2569, moneyType }).items.map((item) => item.id)].sort();
  assert.deepEqual(ids("Interface"), [2, 3]);
  assert.deepEqual(ids("NonInterface"), [1]);
  assert.deepEqual(ids("unset"), [8]);
  assert.deepEqual(ids(""), [1, 2, 3, 8]);
  assert.equal(report.moneyTypeFilterLabel("NonInterface"), "Non-Interface");
  assert.equal(report.moneyTypeFilterLabel(""), "ทุกประเภท");
  assert.equal(report.parseMoneyTypeFilter("Non-Interface"), "NonInterface");
  assert.equal(report.parseMoneyTypeFilter("bogus"), "");
});

test("ค่าเดือนในตัวกรองอ่านจาก YYYY-MM และไม่เกินเดือนปัจจุบัน", () => {
  assert.deepEqual({ ...report.parseReportMonth("2026-10", "2026-11-30") }, { year: 2026, month: 10 });
  assert.deepEqual({ ...report.parseReportMonth("", "2026-11-30") }, { year: 2026, month: 11 });
  assert.deepEqual({ ...report.parseReportMonth("2027-01", "2026-11-30") }, { year: 2026, month: 11 });
  assert.deepEqual({ ...report.parseReportMonth("junk", "2026-11-30") }, { year: 2026, month: 11 });
});

test("ไฟล์ Excel มี 2 ชีตตามโครงสร้างต้นแบบ พร้อมลงชื่อผู้จัดทำและตำแหน่งท้ายรายงาน", async () => {
  const built = report.buildMonthlyAssetReport(ALL, { ...OCT_2569, moneyType: "Interface" });
  const sheets = sheet.monthlyReportSheets(built, { scopeLabel: "สสจ.สตูล", generatedOn: "2026-11-30" });
  assert.deepEqual([...sheets.map((item) => item.name)], ["ทะเบียนทรัพย์สิน สรุปรวม", "ทะเบียนทรัพย์สิน หน่วยงาน พัสดุ"]);
  const values = (rows) => rows.map((row) => row.map((cell) => cell?.v ?? ""));
  const summary = values(sheets[0].rows);
  assert.deepEqual([...summary[3]], ["ลำดับ", "รายการ", "มูลค่าตามบัญชี", "ค่าเสื่อมราคาประจำปี", "ค่าเสื่อมราคาสะสมยกไป", "มูลค่าสุทธิ"]);
  assert.ok(summary.some((row) => row[1] === "จำนวนเงินรวม" && row[2] === built.totals.cost));
  assert.match(summary[1][0], /ตุลาคม 2569/);
  assert.match(summary[1][0], /ประเภทการนำเข้าข้อมูลเงิน: Interface/);
  const detail = values(sheets[1].rows);
  assert.deepEqual([...detail[3]], ["ลำดับที่", "วัน เดือน ปี ที่ได้มา", "เลขครุภัณฑ์", "รหัสสินทรัพย์", "รายการ", "จำนวนหน่วย", "ราคาหน่วย", "มูลค่ารวม", "อายุใช้งาน", "ค่าเสื่อมราคา/ปี", "ค่าเสื่อมสะสมยกมา", "ประจำเดือน ต.ค. 69", "ค่าเสื่อมยกไป", "มูลค่าสุทธิ", "ประเภทการนำเข้าข้อมูลเงิน"]);
  assert.equal(detail[4][14], "Interface");
  for (const rows of [summary, detail]) {
    const flat = rows.flat().join("\n");
    assert.match(flat, /ลงชื่อ\.+ ผู้จัดทำ/);
    assert.match(flat, /ตำแหน่ง\.+/);
    assert.ok(rows.findIndex((row) => String(row.join("")).startsWith("ลงชื่อ") || row.some((cell) => String(cell).startsWith("ลงชื่อ"))) > rows.length - 4, "ลงชื่ออยู่ท้ายรายงาน");
  }
  assert.ok(writeWorkbook(sheets).length > 1000);
});
