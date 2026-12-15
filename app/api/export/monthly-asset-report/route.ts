import { NextRequest, NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { loadMonthlyReport } from "@/lib/monthly-asset-report-db";
import { monthlyReportSheets } from "@/lib/monthly-asset-report-sheet";
import { hasPermission } from "@/lib/role-permissions";
import { readRequestIp, recordSecurityEvent } from "@/lib/security";
import { writeWorkbook } from "@/lib/xlsx-writer";

/** รายงานประจำเดือนของครุภัณฑ์ (Excel 2 ชีต) — ?month=YYYY-MM&moneyType=Interface|NonInterface|unset&facility=ID */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    await recordSecurityEvent({ eventType: "api_unauthorized", ipAddress: readRequestIp(req.headers), path: req.nextUrl.pathname, detail: "พยายาม export รายงานประจำเดือนโดยไม่มี session" });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!(await hasPermission(user.role, "reports.view"))) {
    await recordSecurityEvent({ eventType: "api_forbidden", ipAddress: readRequestIp(req.headers), identity: user.fullName, path: req.nextUrl.pathname, detail: "ไม่มีสิทธิ์ export รายงานประจำเดือน" });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const params = req.nextUrl.searchParams;
  const loaded = await loadMonthlyReport(user, { month: params.get("month"), moneyType: params.get("moneyType"), facility: params.get("facility") });
  if (!loaded.ok) return NextResponse.json({ error: loaded.error }, { status: loaded.status });
  const buffer = writeWorkbook(monthlyReportSheets(loaded.report, { scopeLabel: loaded.scopeLabel, generatedOn: loaded.today }));
  const suffix = loaded.report.moneyType ? `-${loaded.report.moneyType}` : "";
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="atacs-monthly-asset-report-${loaded.monthValue}${suffix}.xlsx"`,
    },
  });
}
