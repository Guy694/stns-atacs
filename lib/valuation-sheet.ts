import { assetClassLabel } from "@/lib/asset-classes";
import { assetStatusLabel } from "@/lib/asset-status";
import { summarizeValuation, VALUATION_STATUS_LABELS, type Valuation, type ValuationInput, type ValuationReport } from "@/lib/asset-valuation";

/**
 * รายงานสรุปมูลค่าคงเหลือครุภัณฑ์ (พิมพ์ A4) — ตัวกรอง + สรุปแยกหน่วยงาน
 * ตัวเลขทั้งหมดมาจาก summarizeValuation เพื่อให้ตรงกับหน้ารายงานและไฟล์ CSV
 */
export type ValuationSheetAsset = ValuationInput & {
  id: number;
  assetName: string;
  assetRegistrationNo?: string | null;
  facilityId: number;
  facilityName: string;
  assetClass: string;
};

export type ValuationSheetFilter = { assetClass?: string; facilityId?: number };

export function filterValuationAssets<T extends ValuationSheetAsset>(assets: T[], filter: ValuationSheetFilter): T[] {
  return assets.filter(
    (asset) =>
      (!filter.assetClass || asset.assetClass === filter.assetClass) &&
      (!filter.facilityId || Number(asset.facilityId) === Number(filter.facilityId))
  );
}

export type ValuationFacilityRow = {
  facilityId: number;
  facilityName: string;
  totals: ValuationReport<unknown>["totals"];
};

export function buildValuationSheet<T extends ValuationSheetAsset>(assets: T[], fiscalYearBE: number, today: string) {
  const report = summarizeValuation(assets, fiscalYearBE, today);
  const groups = new Map<number, { name: string; items: T[] }>();
  for (const asset of assets) {
    const group = groups.get(asset.facilityId) ?? { name: asset.facilityName, items: [] };
    group.items.push(asset);
    groups.set(asset.facilityId, group);
  }
  const byFacility: ValuationFacilityRow[] = [...groups.entries()]
    .map(([facilityId, group]) => ({ facilityId, facilityName: group.name, totals: summarizeValuation(group.items, fiscalYearBE, today).totals }))
    .sort((a, b) => a.facilityName.localeCompare(b.facilityName, "th"));
  return { report, byFacility };
}

const LIFE_SOURCE_LABELS = { override: "กำหนดเองรายชิ้น", schedule: "ตามตารางอายุการใช้งาน", none: "ไม่ทราบอายุการใช้งาน" } as const;

/** หัวคอลัมน์ไฟล์ CSV ทะเบียนค่าเสื่อมราคา (ภาษาไทย) */
export function valuationCsvHeader(fiscalYear: number) {
  return [
    "รหัสอ้างอิงในระบบ", "เลขครุภัณฑ์", "ชื่อครุภัณฑ์", "หน่วยงาน", "ประเภทครุภัณฑ์", "ประเภทตามตารางค่าเสื่อม", "สถานะ",
    "วันเริ่มคิดค่าเสื่อม", "ราคาทุน (บาท)", "อายุการใช้งาน (ปี)", "ที่มาของอายุการใช้งาน", "ค่าเสื่อมราคาต่อปี",
    `ค่าเสื่อมราคาปีงบ ${fiscalYear}`, "ค่าเสื่อมสะสม", "มูลค่าสุทธิ", "วันที่ตัดค่าเสื่อมครบ", "สถานะการคิดค่าเสื่อม", "ข้อมูล ณ วันที่",
  ];
}

type CsvItem = {
  asset: { id: number; assetRegistrationNo?: string | null; assetName: string; facilityName: string; assetClass: string; currentStatus?: string | null };
  valuation: Pick<Valuation, "status" | "startDate" | "cost" | "life" | "annualDepreciation" | "accumulated" | "bookValue" | "fullyDepreciatedOn">;
  depreciationThisYear: number;
};

export function valuationCsvRow({ asset, valuation, depreciationThisYear }: CsvItem, asOf: string) {
  const ok = valuation.status === "ok";
  return [
    asset.id, asset.assetRegistrationNo ?? "", asset.assetName, asset.facilityName, assetClassLabel(asset.assetClass, "full"), valuation.life.categoryLabel,
    assetStatusLabel(asset.currentStatus), valuation.startDate ?? "", valuation.cost ?? "", valuation.life.years ?? "", LIFE_SOURCE_LABELS[valuation.life.source] ?? valuation.life.source,
    ok ? valuation.annualDepreciation.toFixed(2) : "", ok ? depreciationThisYear.toFixed(2) : "",
    ok ? valuation.accumulated.toFixed(2) : "", valuation.bookValue ?? "", ok ? valuation.fullyDepreciatedOn ?? "" : "",
    VALUATION_STATUS_LABELS[valuation.status], asOf,
  ];
}
