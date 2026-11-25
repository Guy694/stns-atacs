import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const cp = loadTs("lib/computer-procurement.ts");
const TODAY = "2026-11-25";
const health = (extra = {}) => JSON.stringify({ volumes: [{ mount: "C:", totalGb: 237, freeGb: 120, isSystem: true }], physicalDisks: [{ model: "Samsung SSD", mediaType: "SSD", healthStatus: "Healthy" }], antivirus: [], memoryTotalMb: 16384, memoryAvailableMb: 8000, ...extra });
const device = (extra = {}) => ({
  id: 1, hostname: "PC-01", facilityName: "รพ.สต.ทดสอบ", cpuModel: "Intel(R) Core(TM) i5-10400 CPU @ 2.90GHz", manufacturerBrand: "Dell", manufacturerModel: "OptiPlex 3080",
  operatingSystem: "Microsoft Windows 11 Pro", ramMb: 16384, agentVersion: "2.3.0", serialNumber: "SN1", diskTotalGb: 237, diskFreeGb: 120,
  lastSeenAt: "2026-11-25 09:00:00", healthJson: health(), linkedAssetId: null, isActive: true, ...extra,
});

test("ประเมิน CPU ตามขั้นต่ำ Windows 11", () => {
  assert.deepEqual(cp.assessCpu("Intel(R) Core(TM) i5-4590 CPU @ 3.30GHz").win11, false);
  assert.equal(cp.assessCpu("Intel(R) Core(TM) i5-4590 CPU").generation, 4);
  assert.equal(cp.assessCpu("Intel(R) Core(TM) i7-8700").win11, true);
  assert.equal(cp.assessCpu("12th Gen Intel(R) Core(TM) i5-12400").generation, 12);
  assert.equal(cp.assessCpu("Intel(R) Core(TM) Ultra 5 125U").win11, true);
  assert.equal(cp.assessCpu("Intel(R) Core(TM)2 Duo CPU E7500").win11, false);
  assert.equal(cp.assessCpu("AMD Ryzen 5 1600 Six-Core Processor").win11, false);
  assert.equal(cp.assessCpu("AMD Ryzen 5 3500U with Radeon Vega").win11, true);
  assert.equal(cp.assessCpu("Intel(R) Celeron(R) CPU J1900").lowEnd, true);
  assert.equal(cp.assessCpu("Intel(R) Celeron(R) CPU J1900").win11, null);
  assert.equal(cp.assessCpu(null).win11, null);
});

test("เครื่องสเปกดีใช้งานต่อได้", () => {
  const item = cp.assessComputer(device(), null, undefined, TODAY);
  assert.equal(item.decision, "keep");
  assert.equal(item.reasons.length, 0);
});

test("CPU ไม่รองรับ Windows 11 → ควรจัดซื้อทดแทน", () => {
  const item = cp.assessComputer(device({ cpuModel: "Intel(R) Core(TM) i3-3220", operatingSystem: "Microsoft Windows 10 Pro" }), null, undefined, TODAY);
  assert.equal(item.decision, "replace");
  assert.ok(item.reasons.includes("cpu-unsupported"));
  assert.equal(cp.upgradeAdvice(item), "จัดซื้อเครื่องใหม่");
});

test("RAM น้อย + HDD แต่ CPU ใหม่ → อัปเกรด", () => {
  const item = cp.assessComputer(device({ ramMb: 4096, healthJson: health({ memoryTotalMb: 4096, physicalDisks: [{ model: "WDC WD10EZEX", mediaType: "HDD", healthStatus: "Healthy" }] }) }), null, undefined, TODAY);
  assert.equal(item.decision, "upgrade");
  assert.ok(item.reasons.includes("ram-below-8") && item.reasons.includes("hdd"));
  assert.match(cp.upgradeAdvice(item), /RAM/);
  assert.match(cp.upgradeAdvice(item), /SSD/);
});

test("เกินอายุ + ซ่อมบ่อย จากทะเบียน → ควรจัดซื้อทดแทน", () => {
  const asset = { id: 9, assetNumber: "7440-001-0001", assetName: "คอมพิวเตอร์", assetClass: "IT", assetCategory: "Hardware", purchasePrice: "24000.00", purchaseDate: "2019-01-10", currentStatus: "Active" };
  const item = cp.assessComputer(device({ linkedAssetId: 9 }), asset, { recentCount: 4, totalCount: 5, totalCost: 3000 }, TODAY);
  assert.ok(item.reasons.includes("over-age"));
  assert.ok(item.reasons.includes("frequent-repair"));
  assert.equal(item.decision, "replace");
  assert.ok(item.ageYears > 7);
});

test("สรุปรายงาน: ไม่นับเครื่องที่ถอนการติดตั้ง และนับเครื่องที่ยังไม่ผูก", () => {
  const report = cp.buildComputerProcurementReport(
    [device(), device({ id: 2, cpuModel: "Intel(R) Core(TM) i5-2400" }), device({ id: 3, isActive: false })],
    new Map(), new Map(), TODAY,
  );
  assert.equal(report.total, 2);
  assert.equal(report.counts.replace, 1);
  assert.equal(report.counts.keep, 1);
  assert.equal(report.unlinked, 2);
  assert.equal(report.items[0].device.id, 2);
});
