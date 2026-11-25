import { NextRequest, NextResponse } from "next/server";

import { listAgentDevices } from "@/lib/agent";
import { fiscalYearOf } from "@/lib/asset-valuation";
import { getCurrentUser } from "@/lib/auth";
import { getFacilityById, listAssetsByIds } from "@/lib/assets";
import { buildComputerProcurementReport } from "@/lib/computer-procurement";
import { buildComputerProcurementWorkbook } from "@/lib/computer-procurement-report";
import { getFacilityScopeId } from "@/lib/facility-scope";
import { todayBangkok } from "@/lib/local-date";
import { DEFAULT_REPLACEMENT_RULES, repairWindowStart } from "@/lib/replacement-plan";
import { getRepairStats } from "@/lib/replacement-plan-db";
import { hasPermission } from "@/lib/role-permissions";
import { readRequestIp, recordSecurityEvent } from "@/lib/security";

/** รายงานประกอบการพิจารณาจัดซื้อคอมพิวเตอร์ (Excel) จากหน้าสุขภาพเครื่องคอมพิวเตอร์ — สิทธิ์และขอบเขตเดียวกับหน้านั้น */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    await recordSecurityEvent({ eventType: "api_unauthorized", ipAddress: readRequestIp(req.headers), path: req.nextUrl.pathname, detail: "พยายาม export รายงานจัดซื้อคอมพิวเตอร์โดยไม่มี session" });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const allowed = user.role === "admin" || (await hasPermission(user.role, "agent.manage"));
  if (!allowed || user.role === "viewer") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const facilityScopeId = getFacilityScopeId(user);
  if (facilityScopeId === null) return NextResponse.json({ error: "No facility scope" }, { status: 403 });
  const requested = Number(req.nextUrl.searchParams.get("facility")) || 0;
  // เจ้าหน้าที่ได้เฉพาะหน่วยงานตัวเองเสมอ ผู้ดูแลระบบเลือกหน่วยงานได้
  const facilityId = facilityScopeId ?? (requested > 0 ? requested : undefined);

  const today = todayBangkok();
  const devices = await listAgentDevices(facilityId ? { facilityId } : undefined);
  const linkedIds = [...new Set(devices.map((device) => device.linkedAssetId).filter((id): id is number => Boolean(id)))];
  const [assets, repairStats, facility] = await Promise.all([
    listAssetsByIds(linkedIds),
    getRepairStats(repairWindowStart(today, DEFAULT_REPLACEMENT_RULES.repairWindowYears), facilityId ? [facilityId] : undefined),
    facilityId ? getFacilityById(facilityId) : Promise.resolve(null),
  ]);
  const assetsById = new Map(assets.map((asset) => [asset.id, { ...asset, subtypeName: asset.extensions[asset.assetClass]?.subtypeName }]));
  const report = buildComputerProcurementReport(devices, assetsById, repairStats, today);
  const buffer = buildComputerProcurementWorkbook(report.items, report.reasonCounts, {
    scopeLabel: facility?.name ?? (facilityId ? `หน่วยงาน #${facilityId}` : "ทุกหน่วยงาน"),
    fiscalYear: fiscalYearOf(today) + 1,
    printedBy: user.fullName,
  });
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="atacs-computer-procurement-${today}.xlsx"`,
      "cache-control": "private, no-store",
    },
  });
}
