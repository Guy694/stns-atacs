import { MONEY_INTERFACE_TYPES, moneyInterfaceTypeLabel } from "@/lib/acquisition-options";
import { DEPRECIATION_CATEGORIES } from "@/lib/asset-depreciation";
import { formatAssetNumber } from "@/lib/asset-number";
import { accumulatedDepreciation, fiscalYearOf, fiscalYearRange, isDisposedBy, valueAsset, type ValuationInput } from "@/lib/asset-valuation";

/**
 * รายงานประจำเดือนของครุภัณฑ์ (ทะเบียนทรัพย์สิน สรุปรวม + ทะเบียนทรัพย์สิน หน่วยงาน พัสดุ)
 * ใช้วิธีคิดค่าเสื่อมเดียวกับทั้งระบบ (lib/asset-valuation.ts: เส้นตรง ตามอัตราในตาราง คิดรายวัน ราคาซาก 1 บาท)
 *   ค่าเสื่อมสะสมยกมา  = ค่าเสื่อมสะสมถึงวันก่อนวันแรกของเดือน
 *   ประจำเดือน         = ค่าเสื่อมของเดือนที่เลือก
 *   ค่าเสื่อมยกไป       = ค่าเสื่อมสะสมถึงวันสุดท้ายของเดือน
 *   ค่าเสื่อมราคาประจำปี (สรุปรวม) = ค่าเสื่อมตั้งแต่ 1 ต.ค. ของปีงบถึงสิ้นเดือนที่เลือก
 * แสดงเฉพาะรายการที่คิดค่าเสื่อม (ถึงเกณฑ์และข้อมูลครบ) ที่ยังอยู่ในทะเบียน ณ สิ้นเดือน รายการอื่นสรุปเป็นจำนวน
 */
export type MonthlyReportAsset = ValuationInput & {
  id: number;
  assetName: string;
  assetRegistrationNo?: string | null;
  assetCodePrefix?: string | null;
  assetAccountingCode?: string | null;
  moneyInterfaceType?: string | null;
  facilityId: number;
  facilityName: string;
};

/** "" = ทุกประเภท, "unset" = ยังไม่ระบุประเภทการนำเข้าข้อมูลเงิน */
export type MoneyTypeFilter = "" | "Interface" | "NonInterface" | "unset";

export const MONEY_TYPE_FILTERS: ReadonlyArray<{ value: MoneyTypeFilter; label: string }> = [
  { value: "", label: "ทุกประเภท" },
  ...MONEY_INTERFACE_TYPES.map((option) => ({ value: option.value as MoneyTypeFilter, label: option.label })),
  { value: "unset", label: "ยังไม่ระบุ" },
];

export function parseMoneyTypeFilter(raw?: string | null): MoneyTypeFilter {
  const key = (raw ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "");
  return MONEY_TYPE_FILTERS.find((option) => option.value && option.value.toLowerCase() === key)?.value ?? "";
}

export function moneyTypeFilterLabel(filter: MoneyTypeFilter) {
  return MONEY_TYPE_FILTERS.find((option) => option.value === filter)?.label ?? "ทุกประเภท";
}

const THAI_MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const THAI_MONTHS_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const pad = (value: number) => String(value).padStart(2, "0");
const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** ค่า ?month=YYYY-MM → ปี/เดือน (ค.ศ.) ค่าว่าง ผิดรูปแบบ หรือเดือนในอนาคตใช้เดือนปัจจุบัน */
export function parseReportMonth(raw: string | null | undefined, today: string) {
  const current = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  const match = /^(\d{4})-(\d{2})$/.exec((raw ?? "").trim());
  if (!match) return current;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12 || year < 1950) return current;
  if (year * 12 + month > current.year * 12 + current.month) return current;
  return { year, month };
}

export function reportPeriod(year: number, month: number) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const start = `${year}-${pad(month)}-01`;
  const end = `${year}-${pad(month)}-${pad(lastDay)}`;
  const yearBE = year + 543;
  const fiscalYear = fiscalYearOf(start);
  return {
    year, month, start, end, fiscalYear,
    fiscalYearStart: fiscalYearRange(fiscalYear).start,
    monthLabel: `${THAI_MONTHS_SHORT[month - 1]} ${String(yearBE).slice(-2)}`,
    fullLabel: `${THAI_MONTHS[month - 1]} ${yearBE}`,
  };
}

const dayBefore = (iso: string) => new Date(new Date(`${iso}T00:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);

export type MonthlyReportItem = {
  id: number;
  facilityName: string;
  acquiredOn: string;
  assetNumber: string;
  accountingCode: string;
  name: string;
  units: number;
  unitPrice: number;
  total: number;
  lifeYears: number;
  annualDepreciation: number;
  broughtForward: number;
  monthDepreciation: number;
  carriedForward: number;
  netValue: number;
  yearToDateDepreciation: number;
  moneyTypeLabel: string;
  categoryId: number | null;
  categoryLabel: string;
};

export type MonthlySummaryRow = {
  categoryId: number;
  label: string;
  count: number;
  cost: number;
  yearToDateDepreciation: number;
  carriedForward: number;
  netValue: number;
};

export function buildMonthlyAssetReport<T extends MonthlyReportAsset>(
  assets: readonly T[],
  options: { year: number; month: number; today: string; moneyType?: MoneyTypeFilter }
) {
  if (!Number.isInteger(options.month) || options.month < 1 || options.month > 12) throw new Error("เดือนไม่ถูกต้อง");
  const period = reportPeriod(options.year, options.month);
  if (period.start > options.today) throw new Error("ยังออกรายงานของเดือนที่ยังไม่ถึงไม่ได้");
  const moneyType = options.moneyType ?? "";
  const broughtForwardOn = dayBefore(period.start);
  const yearStartBefore = dayBefore(period.fiscalYearStart);
  const excluded = { belowThreshold: 0, missingData: 0, disposed: 0, notYetAcquired: 0 };
  const items: MonthlyReportItem[] = [];

  for (const asset of assets) {
    const type = asset.moneyInterfaceType ?? "";
    if (moneyType === "unset" ? Boolean(type) : moneyType && type !== moneyType) continue;
    if (isDisposedBy(asset, period.end)) { excluded.disposed += 1; continue; }
    const valuation = valueAsset(asset, period.end);
    if (valuation.status === "below-threshold") { excluded.belowThreshold += 1; continue; }
    if (valuation.status === "future") { excluded.notYetAcquired += 1; continue; }
    if (valuation.status !== "ok" || valuation.cost === null || !valuation.startDate || !valuation.life.years) { excluded.missingData += 1; continue; }
    const accumulatedOn = (asOf: string) => asOf < valuation.startDate! ? 0
      : accumulatedDepreciation(valuation.cost!, valuation.startDate!, valuation.life.years!, asOf, valuation.life.annualRate);
    const broughtForward = accumulatedOn(broughtForwardOn);
    const carriedForward = valuation.accumulated;
    items.push({
      id: asset.id,
      facilityName: asset.facilityName,
      acquiredOn: valuation.startDate,
      assetNumber: formatAssetNumber(asset.assetCodePrefix, asset.assetRegistrationNo),
      accountingCode: asset.assetAccountingCode ?? "",
      name: asset.assetName,
      units: 1,
      unitPrice: valuation.cost,
      total: valuation.cost,
      lifeYears: valuation.life.years,
      annualDepreciation: valuation.annualDepreciation,
      broughtForward,
      monthDepreciation: round2(carriedForward - broughtForward),
      carriedForward,
      netValue: round2(valuation.cost - carriedForward),
      yearToDateDepreciation: round2(carriedForward - accumulatedOn(yearStartBefore)),
      moneyTypeLabel: moneyInterfaceTypeLabel(type) || "ยังไม่ระบุ",
      categoryId: valuation.life.categoryId,
      categoryLabel: valuation.life.categoryLabel,
    });
  }
  items.sort((a, b) => a.acquiredOn.localeCompare(b.acquiredOn) || a.assetNumber.localeCompare(b.assetNumber, "th") || a.id - b.id);

  const summary: MonthlySummaryRow[] = DEPRECIATION_CATEGORIES.map((category) => {
    const rows = items.filter((item) => item.categoryId === category.id);
    const sum = (key: "total" | "yearToDateDepreciation" | "carriedForward" | "netValue") => round2(rows.reduce((total, item) => total + item[key], 0));
    return { categoryId: category.id, label: category.label, count: rows.length, cost: sum("total"), yearToDateDepreciation: sum("yearToDateDepreciation"), carriedForward: sum("carriedForward"), netValue: sum("netValue") };
  });
  const totals = {
    count: summary.reduce((total, row) => total + row.count, 0),
    cost: round2(summary.reduce((total, row) => total + row.cost, 0)),
    yearToDateDepreciation: round2(summary.reduce((total, row) => total + row.yearToDateDepreciation, 0)),
    carriedForward: round2(summary.reduce((total, row) => total + row.carriedForward, 0)),
    netValue: round2(summary.reduce((total, row) => total + row.netValue, 0)),
  };
  return { period, moneyType, items, summary, totals, excluded };
}

export type MonthlyAssetReport = ReturnType<typeof buildMonthlyAssetReport>;

/** วันที่ได้มาแบบในไฟล์ต้นแบบ เช่น 10 ม.ค. 69 */
export function shortThaiDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${THAI_MONTHS_SHORT[month - 1]} ${String(year + 543).slice(-2)}`;
}
