/**
 * รายงานประกอบการพิจารณาจัดซื้อคอมพิวเตอร์ทดแทน
 * รวมสเปกเครื่องจริงจาก ATACS Agent (CPU, RAM, ดิสก์, OS, สถานะฮาร์ดดิสก์, แบตเตอรี่)
 * กับข้อมูลทะเบียนครุภัณฑ์ที่ผูกไว้ (อายุ ค่าเสื่อม ประวัติซ่อม) แล้วแนะนำ เปลี่ยนเครื่อง / อัปเกรด / ใช้งานต่อ
 * ตรรกะล้วน ไม่แตะฐานข้อมูล — ผลเป็นข้อเสนอให้คณะกรรมการพิจารณา ไม่ใช่การตัดสินแทน
 */
import { parseHealthJson, operatingSystemEol, type HealthDeviceInput } from "@/lib/agent-health";
import { valueAsset, type ValuationInput } from "@/lib/asset-valuation";
import { DEFAULT_REPLACEMENT_RULES, yearsBetween, type RepairStats, type ReplacementRules } from "@/lib/replacement-plan";

export type ProcurementDecision = "replace" | "upgrade" | "keep";

export const PROCUREMENT_DECISION_LABELS: Record<ProcurementDecision, string> = {
  replace: "ควรจัดซื้อทดแทน",
  upgrade: "อัปเกรดได้ (ไม่ต้องซื้อใหม่)",
  keep: "ใช้งานต่อได้",
};

export type ProcurementReason =
  | "cpu-unsupported"
  | "cpu-low-end"
  | "os-eol-legacy"
  | "os-win10"
  | "disk-failing"
  | "broken"
  | "over-age"
  | "frequent-repair"
  | "repair-cost"
  | "ram-low"
  | "ram-below-8"
  | "hdd"
  | "disk-small"
  | "battery";

export const PROCUREMENT_REASON_LABELS: Record<ProcurementReason, string> = {
  "cpu-unsupported": "CPU รุ่นเก่า ไม่รองรับ Windows 11",
  "cpu-low-end": "CPU ระดับเริ่มต้น (Celeron/Pentium/Atom)",
  "os-eol-legacy": "Windows 7/8 หรือเก่ากว่า หมดการสนับสนุน",
  "os-win10": "ยังใช้ Windows 10 (หมดการสนับสนุน 14 ต.ค. 2568)",
  "disk-failing": "ฮาร์ดดิสก์แจ้งเตือนความเสียหาย",
  broken: "สถานะในทะเบียน: ชำรุด",
  "over-age": "ใช้งานเกินอายุตามตาราง/ตัดค่าเสื่อมครบ",
  "frequent-repair": "ซ่อมบ่อย",
  "repair-cost": "ค่าซ่อมสะสมสูง",
  "ram-low": "RAM ต่ำกว่า 4 GB",
  "ram-below-8": "RAM ต่ำกว่า 8 GB",
  hdd: "ใช้ฮาร์ดดิสก์จานหมุน (HDD) ไม่มี SSD",
  "disk-small": "ไดรฟ์ระบบเล็กกว่า 128 GB",
  battery: "แบตเตอรี่เสื่อม (< 50%)",
};

/** เหตุผลที่แก้ด้วยการอัปเกรดชิ้นส่วนไม่ได้ (ต้องเปลี่ยนเครื่อง) */
const REPLACE_REASONS = new Set<ProcurementReason>(["cpu-unsupported", "broken"]);
/** เหตุผลที่แก้ได้ด้วยการเพิ่ม/เปลี่ยนชิ้นส่วน */
const UPGRADE_REASONS = new Set<ProcurementReason>(["ram-low", "ram-below-8", "hdd", "disk-small", "disk-failing", "battery", "os-win10"]);
/** สัญญาณว่าเครื่องหมดสภาพโดยรวม — สองข้อขึ้นไปถือว่าไม่คุ้มอัปเกรด */
const WEAR_REASONS = new Set<ProcurementReason>(["over-age", "frequent-repair", "repair-cost", "cpu-low-end", "os-eol-legacy", "disk-failing"]);

const REASON_POINTS: Record<ProcurementReason, number> = {
  "cpu-unsupported": 4, broken: 4, "os-eol-legacy": 3, "disk-failing": 3, "over-age": 2, "frequent-repair": 2, "repair-cost": 2,
  "cpu-low-end": 2, "ram-low": 2, "os-win10": 1, "ram-below-8": 1, hdd: 1, "disk-small": 1, battery: 1,
};

export type CpuAssessment = { vendor: "intel" | "amd" | "apple" | "other" | null; generation: number | null; win11: boolean | null; lowEnd: boolean };

/**
 * ประเมิน CPU จากชื่อรุ่น — ขั้นต่ำ Windows 11: Intel Core รุ่นที่ 8 ขึ้นไป, AMD Ryzen 2000 ขึ้นไป
 * คืน win11 = null เมื่อไม่แน่ใจ (ไม่นับเป็นเหตุผลให้เปลี่ยนเครื่อง)
 */
export function assessCpu(model: string | null | undefined): CpuAssessment {
  const text = (model ?? "").replace(/\((?:tm|r)\)/gi, " ").replace(/\s+/g, " ").trim();
  if (!text) return { vendor: null, generation: null, win11: null, lowEnd: false };
  const lower = text.toLowerCase();
  if (/apple\s+m\d/.test(lower)) return { vendor: "apple", generation: null, win11: null, lowEnd: false };
  if (lower.includes("intel")) {
    const lowEnd = /\b(celeron|pentium|atom)\b/.test(lower);
    if (/core\s+ultra/.test(lower)) return { vendor: "intel", generation: 14, win11: true, lowEnd: false };
    const core = /\bi[3579]-(\d{4,5})[a-z]*\b/.exec(lower);
    if (core) {
      const digits = core[1];
      const generation = digits.length === 5 ? Number(digits.slice(0, 2)) : Number(digits[0]);
      return { vendor: "intel", generation, win11: generation >= 8, lowEnd };
    }
    // Core 2 Duo/Quad และ Core i รุ่นแรก (เช่น i5 650 ไม่มีขีด) เก่ากว่ารุ่นที่ 8 แน่นอน
    if (/core\s*2|core\s+i[3579]\s+\d{3}\b/.test(lower)) return { vendor: "intel", generation: 1, win11: false, lowEnd };
    // Pentium Gold/Silver และ Celeron รุ่นใหม่บางรุ่นรองรับ — ไม่ฟันธง
    return { vendor: "intel", generation: null, win11: null, lowEnd };
  }
  if (lower.includes("amd")) {
    const ryzen = /ryzen\s+(?:threadripper\s+)?\d?\s*(?:pro\s+)?(\d)(\d{2,3})/.exec(lower);
    if (ryzen) {
      const series = Number(ryzen[1]);
      return { vendor: "amd", generation: series, win11: series >= 2, lowEnd: false };
    }
    if (/\b(athlon|sempron|phenom|fx-|a\d{1,2}-|e\d?-)/.test(lower)) return { vendor: "amd", generation: null, win11: /athlon\s+(gold|silver)\s+3\d{3}/.test(lower) ? true : false, lowEnd: true };
    return { vendor: "amd", generation: null, win11: null, lowEnd: false };
  }
  return { vendor: "other", generation: null, win11: null, lowEnd: false };
}

export type StorageAssessment = { kind: "ssd" | "hdd" | "unknown"; systemTotalGb: number | null };

export function assessStorage(device: HealthDeviceInput): StorageAssessment {
  const health = parseHealthJson(device.healthJson);
  const disks = health?.physicalDisks ?? [];
  const types = disks.map((disk) => `${disk.mediaType ?? ""} ${disk.model ?? ""}`.toLowerCase());
  const hasSsd = types.some((value) => /ssd|nvme|solid/.test(value));
  const hasHdd = types.some((value) => /\bhdd\b|hard disk/.test(value) && !/ssd|nvme/.test(value));
  const system = health?.volumes.find((volume) => volume.isSystem) ?? health?.volumes.find((volume) => /^(c:|\/)$/i.test(volume.mount));
  return {
    kind: hasSsd ? "ssd" : hasHdd ? "hdd" : "unknown",
    systemTotalGb: system?.totalGb ?? device.diskTotalGb ?? null,
  };
}

export type ProcurementDevice = HealthDeviceInput & {
  id: number;
  hostname: string | null;
  facilityName: string;
  cpuModel: string | null;
  manufacturerBrand: string | null;
  manufacturerModel: string | null;
  currentUser?: string | null;
  linkedAssetId: number | null;
  isActive: boolean;
  uninstalledAt?: string | null;
};

export type ProcurementAsset = ValuationInput & {
  id: number;
  assetNumber: string;
  assetName: string;
  workGroupName?: string | null;
  currentStatus?: string;
};

export type ProcurementItem<D extends ProcurementDevice, A extends ProcurementAsset> = {
  device: D;
  asset: A | null;
  cpu: CpuAssessment;
  storage: StorageAssessment;
  ramGb: number | null;
  ageYears: number | null;
  lifeYears: number | null;
  bookValue: number | null;
  repairs: RepairStats;
  batteryHealthPercent: number | null;
  reasons: ProcurementReason[];
  score: number;
  decision: ProcurementDecision;
};

const round1 = (value: number) => Math.round(value * 10) / 10;

export function assessComputer<D extends ProcurementDevice, A extends ProcurementAsset>(
  device: D,
  asset: A | null,
  repairs: RepairStats | undefined,
  today: string,
  rules: ReplacementRules = DEFAULT_REPLACEMENT_RULES,
): ProcurementItem<D, A> {
  const health = parseHealthJson(device.healthJson);
  const cpu = assessCpu(device.cpuModel);
  const storage = assessStorage(device);
  const ramMb = health?.memoryTotalMb ?? device.ramMb;
  const ramGb = ramMb ? round1(ramMb / 1024) : null;
  const stats = repairs ?? { recentCount: 0, totalCount: 0, totalCost: 0 };
  const reasons: ProcurementReason[] = [];
  const os = device.operatingSystem ?? "";

  if (cpu.win11 === false) reasons.push("cpu-unsupported");
  if (cpu.lowEnd) reasons.push("cpu-low-end");
  const eol = operatingSystemEol(os);
  if (eol?.severity === "critical") reasons.push("os-eol-legacy");
  else if (eol) reasons.push("os-win10");

  for (const disk of health?.physicalDisks ?? []) {
    const status = (disk.healthStatus ?? "").toLowerCase();
    if (disk.predictFailure || (status && status !== "healthy" && status !== "ok")) { reasons.push("disk-failing"); break; }
  }
  // RAM ที่ Windows เห็นมักน้อยกว่าที่ติดตั้งเล็กน้อย (หน่วยความจำกราฟิกในตัว) จึงเผื่อไว้
  if (ramMb && ramMb < 3900) reasons.push("ram-low");
  else if (ramMb && ramMb < 7600) reasons.push("ram-below-8");
  if (storage.kind === "hdd") reasons.push("hdd");
  if (storage.systemTotalGb !== null && storage.systemTotalGb > 0 && storage.systemTotalGb < 110) reasons.push("disk-small");
  const battery = health?.batteryHealthPercent ?? null;
  if (battery !== null && battery < 50) reasons.push("battery");

  let ageYears: number | null = null;
  let lifeYears: number | null = null;
  let bookValue: number | null = null;
  if (asset) {
    if (asset.currentStatus === "Broken") reasons.push("broken");
    const valuation = valueAsset(asset, today);
    lifeYears = valuation.life.years;
    bookValue = valuation.bookValue;
    ageYears = valuation.startDate ? yearsBetween(valuation.startDate, today) : null;
    if ((valuation.status === "ok" && valuation.isFullyDepreciated) || (ageYears !== null && lifeYears && ageYears >= lifeYears)) reasons.push("over-age");
    if (stats.recentCount >= rules.repairCountMin) reasons.push("frequent-repair");
    const cost = valuation.cost;
    if (cost && cost > 0 && stats.totalCost > 0 && stats.totalCost / cost >= rules.repairCostRatio) reasons.push("repair-cost");
  }

  const wear = reasons.filter((reason) => WEAR_REASONS.has(reason)).length;
  const decision: ProcurementDecision =
    reasons.some((reason) => REPLACE_REASONS.has(reason)) || wear >= 2 || (reasons.includes("os-eol-legacy") && cpu.win11 !== true)
      ? "replace"
      : reasons.some((reason) => UPGRADE_REASONS.has(reason))
        ? "upgrade"
        : "keep";
  const score = reasons.reduce((total, reason) => total + REASON_POINTS[reason], 0);
  return { device, asset, cpu, storage, ramGb, ageYears, lifeYears, bookValue, repairs: stats, batteryHealthPercent: battery, reasons, score, decision };
}

const DECISION_RANK: Record<ProcurementDecision, number> = { replace: 3, upgrade: 2, keep: 1 };

export function buildComputerProcurementReport<D extends ProcurementDevice, A extends ProcurementAsset>(
  devices: D[],
  assetsById: Map<number, A>,
  repairStats: Map<number, RepairStats>,
  today: string,
  rules: ReplacementRules = DEFAULT_REPLACEMENT_RULES,
) {
  const items = devices
    .filter((device) => device.isActive && !device.uninstalledAt)
    .map((device) => {
      const asset = device.linkedAssetId ? assetsById.get(device.linkedAssetId) ?? null : null;
      return assessComputer(device, asset, asset ? repairStats.get(asset.id) : undefined, today, rules);
    })
    .sort((a, b) => DECISION_RANK[b.decision] - DECISION_RANK[a.decision] || b.score - a.score || (b.ageYears ?? 0) - (a.ageYears ?? 0));
  const count = (decision: ProcurementDecision) => items.filter((item) => item.decision === decision).length;
  const reasonCounts = Object.fromEntries(
    (Object.keys(PROCUREMENT_REASON_LABELS) as ProcurementReason[]).map((reason) => [reason, items.filter((item) => item.reasons.includes(reason)).length]),
  ) as Record<ProcurementReason, number>;
  return {
    items,
    total: items.length,
    counts: { replace: count("replace"), upgrade: count("upgrade"), keep: count("keep") },
    unlinked: items.filter((item) => !item.asset).length,
    win11Ready: items.filter((item) => item.cpu.win11 === true && (item.ramGb ?? 0) >= 3.8).length,
    reasonCounts,
  };
}

/** คำแนะนำการอัปเกรดสั้น ๆ สำหรับคอลัมน์ในรายงาน */
export function upgradeAdvice(item: Pick<ProcurementItem<ProcurementDevice, ProcurementAsset>, "reasons" | "decision">) {
  if (item.decision === "replace") return "จัดซื้อเครื่องใหม่";
  const parts: string[] = [];
  if (item.reasons.includes("ram-low") || item.reasons.includes("ram-below-8")) parts.push("เพิ่ม RAM เป็น 8 GB ขึ้นไป");
  if (item.reasons.includes("hdd") || item.reasons.includes("disk-small")) parts.push("เปลี่ยนเป็น SSD 256 GB ขึ้นไป");
  if (item.reasons.includes("disk-failing") && !parts.some((part) => part.includes("SSD"))) parts.push("เปลี่ยนฮาร์ดดิสก์และสำรองข้อมูล");
  if (item.reasons.includes("os-win10")) parts.push("อัปเกรด Windows 11");
  if (item.reasons.includes("battery")) parts.push("เปลี่ยนแบตเตอรี่");
  return parts.join(", ") || "-";
}
