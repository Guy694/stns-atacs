import { sheetStyle as style, thaiDate } from "@/lib/inspection-sheet";
import { assetStatusLabel } from "@/lib/asset-status";
import {
  PROCUREMENT_DECISION_LABELS,
  PROCUREMENT_REASON_LABELS,
  upgradeAdvice,
  type ProcurementAsset,
  type ProcurementDecision,
  type ProcurementDevice,
  type ProcurementItem,
  type ProcurementReason,
} from "@/lib/computer-procurement";
import { todayBangkok } from "@/lib/local-date";
import { writeWorkbook, type Cell, type CellStyle } from "@/lib/xlsx-writer";

type Meta = { scopeLabel: string; fiscalYear: number; printedBy: string };

const STORAGE_LABEL = { ssd: "SSD", hdd: "HDD", unknown: "-" } as const;
const WIN11_LABEL = (value: boolean | null) => (value === true ? "รองรับ" : value === false ? "ไม่รองรับ" : "ไม่ทราบ");
const DECISIONS: ProcurementDecision[] = ["replace", "upgrade", "keep"];

function fullRow(sheet: Cell[][], merges: string[], cols: number, last: string, value: string, s: CellStyle) {
  sheet.push([{ v: value, s }, ...Array.from({ length: cols - 1 }, () => ({ s }))]);
  merges.push(`A${sheet.length}:${last}${sheet.length}`);
}

/** รายงานประกอบการพิจารณาจัดซื้อคอมพิวเตอร์ (Excel): ชีตสรุปตามหน่วยงาน + ชีตรายเครื่อง */
export function buildComputerProcurementWorkbook<D extends ProcurementDevice, A extends ProcurementAsset>(
  items: ProcurementItem<D, A>[],
  reasonCounts: Record<ProcurementReason, number>,
  meta: Meta,
) {
  const today = todayBangkok();
  const title = `รายงานประกอบการพิจารณาจัดซื้อคอมพิวเตอร์ทดแทน ปีงบประมาณ ${meta.fiscalYear}`;
  const note = `ข้อมูลจาก ATACS Agent และทะเบียนครุภัณฑ์ ณ ${thaiDate(today)} · ${items.length.toLocaleString("th-TH")} เครื่อง · ผลเป็นข้อเสนอเบื้องต้น ให้คณะกรรมการตรวจสอบสภาพจริงก่อนตัดสิน`;

  // ---- ชีตสรุป ----
  const summary: Cell[][] = [];
  const sMerges: string[] = [];
  const sHeights: Record<number, number> = {};
  fullRow(summary, sMerges, 6, "F", title, style.title); sHeights[1] = 24;
  fullRow(summary, sMerges, 6, "F", meta.scopeLabel, style.subtitle);
  fullRow(summary, sMerges, 6, "F", note, style.note);
  summary.push([]);
  summary.push(["หน่วยงาน", "ทั้งหมด", PROCUREMENT_DECISION_LABELS.replace, PROCUREMENT_DECISION_LABELS.upgrade, PROCUREMENT_DECISION_LABELS.keep, "ไม่ได้ผูกทะเบียน"].map((v) => ({ v, s: style.header })));
  sHeights[summary.length] = 34;
  const byFacility = new Map<string, Record<ProcurementDecision | "total" | "unlinked", number>>();
  for (const item of items) {
    const row = byFacility.get(item.device.facilityName) ?? { total: 0, replace: 0, upgrade: 0, keep: 0, unlinked: 0 };
    row.total += 1;
    row[item.decision] += 1;
    if (!item.asset) row.unlinked += 1;
    byFacility.set(item.device.facilityName, row);
  }
  const firstFacilityRow = summary.length + 1;
  for (const [name, row] of [...byFacility.entries()].sort((a, b) => a[0].localeCompare(b[0], "th"))) {
    summary.push([{ v: name, s: style.wrapText }, ...[row.total, row.replace, row.upgrade, row.keep, row.unlinked].map((v) => ({ v, s: style.center }))]);
  }
  const lastFacilityRow = summary.length;
  if (byFacility.size) {
    summary.push([{ v: "รวม", s: style.totalLabel }, ...["B", "C", "D", "E", "F"].map((col) => ({ f: `SUM(${col}${firstFacilityRow}:${col}${lastFacilityRow})`, s: style.totalCount }))]);
  }
  summary.push([]);
  summary.push([{ v: "เหตุผลที่พบ", s: style.header }, { v: "จำนวนเครื่อง", s: style.header }]);
  for (const reason of Object.keys(PROCUREMENT_REASON_LABELS) as ProcurementReason[]) {
    if (reasonCounts[reason]) summary.push([{ v: PROCUREMENT_REASON_LABELS[reason], s: style.text }, { v: reasonCounts[reason], s: style.center }]);
  }
  summary.push([]);
  fullRow(summary, sMerges, 6, "F", "เกณฑ์: ควรจัดซื้อทดแทน = CPU ไม่รองรับ Windows 11 หรือชำรุด หรือมีสัญญาณเสื่อมสภาพ 2 ข้อขึ้นไป (เกินอายุ ซ่อมบ่อย ค่าซ่อมสูง CPU ระดับเริ่มต้น OS เก่ามาก ดิสก์เสีย) · อัปเกรดได้ = แก้ได้ด้วย RAM/SSD/แบตเตอรี่/ระบบปฏิบัติการ", style.note);
  sHeights[summary.length] = 30;

  // ---- ชีตรายเครื่อง ----
  const headers = [
    "ลำดับ", "ข้อเสนอ", "หน่วยงาน / กลุ่มงาน", "ชื่อเครื่อง", "เลขครุภัณฑ์", "ยี่ห้อ / รุ่น", "CPU", "Win 11", "RAM (GB)", "ดิสก์", "ระบบปฏิบัติการ",
    "อายุ (ปี)", "สถานะทะเบียน", "ซ่อม (ครั้ง / บาท)", "มูลค่าสุทธิ (บาท)", "เหตุผล", "คำแนะนำ",
  ];
  const COLS = headers.length;
  const LAST = "Q";
  const detail: Cell[][] = [];
  const dMerges: string[] = [];
  const dHeights: Record<number, number> = {};
  fullRow(detail, dMerges, COLS, LAST, title, style.title); dHeights[1] = 24;
  fullRow(detail, dMerges, COLS, LAST, meta.scopeLabel, style.subtitle);
  fullRow(detail, dMerges, COLS, LAST, note, style.note);
  detail.push([]);
  detail.push(headers.map((v) => ({ v, s: style.header })));
  const headerRow = detail.length;
  dHeights[headerRow] = 34;
  const money = (value: number) => value.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  items.forEach((item, index) => {
    const disk = item.storage.systemTotalGb ? `${STORAGE_LABEL[item.storage.kind]} ${Math.round(item.storage.systemTotalGb)} GB` : STORAGE_LABEL[item.storage.kind];
    detail.push([
      { v: index + 1, s: style.center },
      { v: PROCUREMENT_DECISION_LABELS[item.decision], s: style.small },
      { v: [item.device.facilityName, item.asset?.workGroupName].filter(Boolean).join("\n"), s: style.small },
      { v: item.device.hostname ?? `Device #${item.device.id}`, s: style.text },
      { v: item.asset?.assetNumber || "ยังไม่ผูก", s: style.text },
      { v: [item.device.manufacturerBrand, item.device.manufacturerModel].filter(Boolean).join(" ") || "-", s: style.small },
      { v: item.device.cpuModel ?? "-", s: style.small },
      { v: WIN11_LABEL(item.cpu.win11), s: style.center },
      { v: item.ramGb ?? "", s: style.center },
      { v: disk, s: style.center },
      { v: item.device.operatingSystem ?? "-", s: style.small },
      { v: item.ageYears ?? "", s: style.center },
      { v: item.asset ? assetStatusLabel(item.asset.currentStatus) : "-", s: style.center },
      { v: item.repairs.totalCount ? `${item.repairs.totalCount} / ${money(item.repairs.totalCost)}` : "-", s: style.small },
      { v: item.bookValue ?? null, s: style.money },
      { v: item.reasons.map((reason) => PROCUREMENT_REASON_LABELS[reason]).join(", ") || "-", s: style.small },
      { v: upgradeAdvice(item), s: style.small },
    ]);
    dHeights[detail.length] = 32;
  });

  detail.push([]);
  const counts = DECISIONS.map((decision) => `${PROCUREMENT_DECISION_LABELS[decision]} ${items.filter((item) => item.decision === decision).length.toLocaleString("th-TH")} เครื่อง`).join(" · ");
  fullRow(detail, dMerges, COLS, LAST, counts, { ...style.note, h: "left" });
  detail.push([], []);
  const signers = ["ผู้จัดทำ", "หัวหน้าเจ้าหน้าที่", "หัวหน้าหน่วยงาน"];
  const spans = [["A", "E"], ["F", "K"], ["L", "Q"]];
  const starts = [0, 5, 11];
  for (const line of [0, 1, 2]) {
    const r = detail.length + 1;
    const cells: Cell[] = Array.from({ length: COLS }, () => null);
    signers.forEach((label, i) => {
      cells[starts[i]] = { v: line === 0 ? "ลงชื่อ ........................................" : line === 1 ? "(........................................)" : label, s: style.sign };
    });
    detail.push(cells);
    spans.forEach(([from, to]) => dMerges.push(`${from}${r}:${to}${r}`));
    dHeights[r] = 22;
  }

  return writeWorkbook([
    { name: "สรุป", rows: summary, merges: sMerges, rowHeights: sHeights, cols: [40, 10, 16, 16, 14, 14], footer: `พิมพ์โดย ${meta.printedBy}` },
    {
      name: "รายเครื่อง",
      rows: detail,
      merges: dMerges,
      rowHeights: dHeights,
      cols: [6, 14, 18, 14, 16, 16, 22, 8, 7, 11, 16, 7, 10, 12, 12, 26, 20],
      freezeRows: headerRow,
      printTitleRows: [headerRow, headerRow],
      landscape: true,
      footer: `พิมพ์โดย ${meta.printedBy}`,
    },
  ]);
}
