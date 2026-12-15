import type { Cell, SheetSpec } from "@/lib/xlsx-writer";
import { moneyTypeFilterLabel, shortThaiDate, type MonthlyAssetReport } from "@/lib/monthly-asset-report";

/**
 * โครงสร้างตามไฟล์ต้นแบบของผู้ใช้ (Google Sheet 2 ชีต) — ใช้ร่วมกันระหว่างไฟล์ Excel และหน้าพิมพ์ PDF
 * เพื่อให้หัวคอลัมน์ ลำดับ และท้ายรายงาน (ลงชื่อผู้จัดทำ) ตรงกันทั้งสองรูปแบบ
 */
export const SUMMARY_SHEET_NAME = "ทะเบียนทรัพย์สิน สรุปรวม";
export const DETAIL_SHEET_NAME = "ทะเบียนทรัพย์สิน หน่วยงาน พัสดุ";
export const SUMMARY_HEADERS = ["ลำดับ", "รายการ", "มูลค่าตามบัญชี", "ค่าเสื่อมราคาประจำปี", "ค่าเสื่อมราคาสะสมยกไป", "มูลค่าสุทธิ"] as const;

export function detailHeaders(monthLabel: string) {
  return [
    "ลำดับที่", "วัน เดือน ปี ที่ได้มา", "เลขครุภัณฑ์", "รหัสสินทรัพย์", "รายการ", "จำนวนหน่วย", "ราคาหน่วย", "มูลค่ารวม",
    "อายุใช้งาน", "ค่าเสื่อมราคา/ปี", "ค่าเสื่อมสะสมยกมา", `ประจำเดือน ${monthLabel}`, "ค่าเสื่อมยกไป", "มูลค่าสุทธิ", "ประเภทการนำเข้าข้อมูลเงิน",
  ];
}

export const SIGNATURE_LINES = [
  "ลงชื่อ.................................................. ผู้จัดทำ",
  "ตำแหน่ง..................................................",
] as const;

export type MonthlyReportMeta = { scopeLabel: string; generatedOn: string };

export function reportSubtitle(report: MonthlyAssetReport, meta: MonthlyReportMeta) {
  return `ประจำเดือน ${report.period.fullLabel} (ปีงบประมาณ ${report.period.fiscalYear}) · หน่วยงาน: ${meta.scopeLabel} · ประเภทการนำเข้าข้อมูลเงิน: ${moneyTypeFilterLabel(report.moneyType)}`;
}

export function excludedNote(report: MonthlyAssetReport) {
  const { belowThreshold, missingData, disposed, notYetAcquired } = report.excluded;
  const parts = [
    belowThreshold ? `ราคาต่ำกว่าเกณฑ์ (ไม่คิดค่าเสื่อม) ${belowThreshold} รายการ` : "",
    missingData ? `ข้อมูลไม่ครบ (ราคา/วันที่ได้มา/อายุการใช้งาน) ${missingData} รายการ` : "",
    disposed ? `จำหน่าย/สูญหายแล้ว ${disposed} รายการ` : "",
    notYetAcquired ? `ได้มาหลังเดือนที่รายงาน ${notYetAcquired} รายการ` : "",
  ].filter(Boolean);
  return parts.length ? `ไม่รวมในรายงาน: ${parts.join(" · ")}` : "";
}

const NUMBER = "#,##0.00";
const header = { bold: true, size: 10, border: true, fill: "D9E1F2", h: "center" as const, v: "center" as const, wrap: true };
const text = { size: 10, border: true, v: "top" as const };
const wrapText = { ...text, wrap: true };
const center = { ...text, h: "center" as const };
const money = { ...text, h: "right" as const, numFmt: NUMBER };
const totalLabel = { ...text, bold: true, h: "center" as const };
const totalMoney = { ...money, bold: true };

function signatureRows(columnCount: number, startRow: number) {
  // ลงชื่อท้ายรายงานชิดขวา (ครึ่งขวาของตาราง)
  const from = Math.max(0, Math.floor(columnCount / 2));
  const rows: Cell[][] = [[], []];
  const merges: string[] = [];
  SIGNATURE_LINES.forEach((line, index) => {
    const row: Cell[] = Array.from({ length: from }, () => null);
    row.push({ v: line, s: { size: 11, h: "center" } });
    rows.push(row);
    const excelRow = startRow + 2 + index + 1;
    merges.push(`${columnLetter(from)}${excelRow}:${columnLetter(columnCount - 1)}${excelRow}`);
  });
  return { rows, merges };
}

function columnLetter(index: number) {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

export function monthlyReportSheets(report: MonthlyAssetReport, meta: MonthlyReportMeta): SheetSpec[] {
  const subtitle = reportSubtitle(report, meta);
  const note = excludedNote(report);

  // ── ชีต 1: สรุปรวมแยกประเภท ──
  const summaryRows: Cell[][] = [
    [{ v: SUMMARY_SHEET_NAME, s: { bold: true, size: 14 } }],
    [{ v: subtitle, s: { size: 10 } }],
    [null],
    SUMMARY_HEADERS.map((label) => ({ v: label, s: header })),
    ...report.summary.map((row, index) => [
      { v: index + 1, s: center },
      { v: row.label, s: text },
      { v: row.cost, s: money },
      { v: row.yearToDateDepreciation, s: money },
      { v: row.carriedForward, s: money },
      { v: row.netValue, s: money },
    ]),
    [
      { v: "", s: text },
      { v: "จำนวนเงินรวม", s: totalLabel },
      { v: report.totals.cost, s: totalMoney },
      { v: report.totals.yearToDateDepreciation, s: totalMoney },
      { v: report.totals.carriedForward, s: totalMoney },
      { v: report.totals.netValue, s: totalMoney },
    ],
    [{ v: "ค่าเสื่อมราคาประจำปี = ค่าเสื่อมตั้งแต่ 1 ต.ค. ของปีงบประมาณถึงสิ้นเดือนที่รายงาน · คิดแบบเส้นตรงตามอัตราในตาราง รายวัน ราคาซาก 1 บาท", s: { size: 9 } }],
    ...(note ? [[{ v: note, s: { size: 9 } }]] : []),
  ];
  const summarySignature = signatureRows(SUMMARY_HEADERS.length, summaryRows.length);

  // ── ชีต 2: รายละเอียดรายการ (แยกหัวข้อตามหน่วยงานเมื่อรายงานหลายหน่วยงาน) ──
  const headers = detailHeaders(report.period.monthLabel);
  const multiFacility = new Set(report.items.map((item) => item.facilityName)).size > 1;
  const detailRows: Cell[][] = [
    [{ v: DETAIL_SHEET_NAME, s: { bold: true, size: 14 } }],
    [{ v: subtitle, s: { size: 10 } }],
    [null],
    headers.map((label) => ({ v: label, s: header })),
  ];
  const merges: string[] = [];
  let order = 0;
  let currentFacility = "";
  const items = multiFacility ? [...report.items].sort((a, b) => a.facilityName.localeCompare(b.facilityName, "th")) : report.items;
  for (const item of items) {
    if (multiFacility && item.facilityName !== currentFacility) {
      currentFacility = item.facilityName;
      detailRows.push([{ v: currentFacility, s: { ...text, bold: true, fill: "F2F2F2" } }, ...headers.slice(1).map(() => ({ v: "", s: { ...text, fill: "F2F2F2" } }))]);
      merges.push(`A${detailRows.length}:${columnLetter(headers.length - 1)}${detailRows.length}`);
    }
    order += 1;
    detailRows.push([
      { v: order, s: center },
      { v: shortThaiDate(item.acquiredOn), s: center },
      { v: item.assetNumber, s: wrapText },
      { v: item.accountingCode, s: text },
      { v: item.name, s: wrapText },
      { v: item.units, s: center },
      { v: item.unitPrice, s: money },
      { v: item.total, s: money },
      { v: item.lifeYears, s: center },
      { v: item.annualDepreciation, s: money },
      { v: item.broughtForward, s: money },
      { v: item.monthDepreciation, s: money },
      { v: item.carriedForward, s: money },
      { v: item.netValue, s: money },
      { v: item.moneyTypeLabel, s: center },
    ]);
  }
  const sum = (key: "total" | "broughtForward" | "monthDepreciation" | "carriedForward" | "netValue") =>
    Math.round(report.items.reduce((total, item) => total + item[key], 0) * 100) / 100;
  detailRows.push([
    { v: "", s: text }, { v: "", s: text }, { v: "", s: text }, { v: "", s: text },
    { v: `รวม ${report.items.length.toLocaleString("th-TH")} รายการ`, s: totalLabel },
    { v: report.items.length, s: { ...center, bold: true } },
    { v: "", s: text },
    { v: sum("total"), s: totalMoney },
    { v: "", s: text }, { v: "", s: text },
    { v: sum("broughtForward"), s: totalMoney },
    { v: sum("monthDepreciation"), s: totalMoney },
    { v: sum("carriedForward"), s: totalMoney },
    { v: sum("netValue"), s: totalMoney },
    { v: "", s: text },
  ]);
  if (note) detailRows.push([{ v: note, s: { size: 9 } }]);
  const detailSignature = signatureRows(headers.length, detailRows.length);

  return [
    {
      name: SUMMARY_SHEET_NAME,
      rows: [...summaryRows, ...summarySignature.rows],
      cols: [8, 34, 18, 18, 20, 18],
      merges: ["A1:F1", "A2:F2", ...summarySignature.merges],
      freezeRows: 4,
      printTitleRows: [4, 4],
      landscape: false,
    },
    {
      name: DETAIL_SHEET_NAME,
      rows: [...detailRows, ...detailSignature.rows],
      cols: [7, 12, 18, 14, 30, 8, 12, 13, 8, 13, 14, 13, 14, 13, 14],
      merges: [`A1:${columnLetter(headers.length - 1)}1`, `A2:${columnLetter(headers.length - 1)}2`, ...merges, ...detailSignature.merges],
      freezeRows: 4,
      printTitleRows: [4, 4],
      landscape: true,
    },
  ];
}
