import "server-only";

import { attachDisposalDates } from "@/lib/asset-disposal-dates";
import { listAssets, listFacilities } from "@/lib/assets";
import type { getCurrentUser } from "@/lib/auth";
import { getAssetFacilityScopeIds, resolveRequestedAssetFacility } from "@/lib/facility-scope";
import { todayBangkok } from "@/lib/local-date";
import { buildMonthlyAssetReport, parseMoneyTypeFilter, parseReportMonth } from "@/lib/monthly-asset-report";

type AuthUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export type MonthlyReportQuery = { month?: string | null; moneyType?: string | null; facility?: string | number | null };

/** หน่วยงานที่ผู้ใช้เลือกได้ในตัวกรอง (ผู้ดูแลระบบ = ทั้งหมด) */
export async function listMonthlyReportFacilities(user: AuthUser) {
  const scopeIds = getAssetFacilityScopeIds(user);
  if (scopeIds === null) return [];
  const rows = await listFacilities(scopeIds ? { facilityIds: scopeIds } : undefined);
  return rows.map((row) => ({ id: Number(row.id), name: String(row.name) }));
}

/** รายงานประจำเดือนตามสิทธิ์ของผู้ใช้ — ใช้ร่วมกันระหว่างหน้ารายงาน ไฟล์ Excel และหน้าพิมพ์ PDF */
export async function loadMonthlyReport(user: AuthUser, query: MonthlyReportQuery) {
  const today = todayBangkok();
  const requested = Number(query.facility) || undefined;
  const scope = resolveRequestedAssetFacility(user, requested);
  if (!scope.ok) return { ok: false as const, status: scope.status, error: scope.error };
  const { year, month } = parseReportMonth(query.month, today);
  const moneyType = parseMoneyTypeFilter(query.moneyType);
  const assets = await attachDisposalDates(await listAssets({ facilityId: scope.facilityId }));
  const report = buildMonthlyAssetReport(
    assets.map((asset) => ({ ...asset, subtypeName: asset.extensions[asset.assetClass]?.subtypeName })),
    { year, month, today, moneyType }
  );
  const scopeLabel = scope.facilityId
    ? (await listFacilities({ facilityId: scope.facilityId }))[0]?.name ?? "หน่วยงานที่เลือก"
    : "ทุกหน่วยงาน";
  const monthValue = `${year}-${String(month).padStart(2, "0")}`;
  const params = new URLSearchParams({ month: monthValue, ...(moneyType ? { moneyType } : {}), ...(scope.facilityId ? { facility: String(scope.facilityId) } : {}) });
  return { ok: true as const, report, scopeLabel: String(scopeLabel), facilityId: scope.facilityId, monthValue, today, query: params.toString() };
}
