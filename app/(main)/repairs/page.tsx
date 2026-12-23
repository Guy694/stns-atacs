import Link from "next/link";
import { redirect } from "next/navigation";

import { StatusBadge } from "@/app/_components/ui/status-badge";
import { AppIcon } from "@/app/_components/ui/icon";
import { EmptyHint } from "@/app/_components/ui/empty-hint";
import { PhotoBackdrop } from "@/app/_components/ui/photo-backdrop";
import { listRepairs, summarizeRepairs } from "@/lib/asset-repairs";
import { fiscalYearOf, fiscalYearRange } from "@/lib/asset-valuation";
import { getCurrentUser } from "@/lib/auth";
import { formatThaiDate } from "@/lib/date-format";
import { getAssetFacilityScopeIds } from "@/lib/facility-scope";
import { canMutateAssets } from "@/lib/permissions";
import {
  REPAIR_PRIORITY_LABELS,
  REPAIR_PRIORITY_TONES,
  REPAIR_STATUS_LABELS,
  REPAIR_STATUS_TONES,
  REPAIR_STATUSES,
  type RepairStatus,
} from "@/lib/repair-options";
import { hasPermission } from "@/lib/role-permissions";
import { todayBangkok } from "@/lib/local-date";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";

const LIST_CAP = 2000;
const PRIORITY_RANK: Record<string, number> = { Urgent: 0, High: 1, Normal: 2, Low: 3 };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const readParam = (p: Record<string, string | string[] | undefined>, key: string) => (Array.isArray(p[key]) ? p[key]?.[0] : p[key]) ?? "";
const baht = (value: number) => value.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const COLUMNS: DataTableColumn[] = [
  { id: "reported", header: "งาน / วันที่แจ้ง", firstDesc: true },
  { id: "asset", header: "ทรัพย์สิน" },
  { id: "problem", header: "ปัญหา", className: "max-w-xs" },
  { id: "priority", header: "ความเร่งด่วน", align: "center" },
  { id: "status", header: "สถานะ", align: "center" },
  { id: "assignee", header: "ผู้รับผิดชอบ" },
  { id: "cost", header: "ค่าใช้จ่าย", align: "right", firstDesc: true },
];
const CSV_HEADERS = ["เลขที่งาน", "วันที่แจ้ง", "ทรัพย์สิน", "เลขทะเบียน", "หน่วยงาน", "ปัญหา", "ความเร่งด่วน", "สถานะ", "ผู้รับผิดชอบ", "ค่าใช้จ่าย (บาท)"];

export default async function RepairsPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!(await hasPermission(user.role, "repairs.view"))) redirect("/dashboard");
  const scopeIds = getAssetFacilityScopeIds(user);
  if (scopeIds === null) redirect("/profile");
  const canManage = canMutateAssets(user) && (await hasPermission(user.role, "repairs.manage"));

  const params = await searchParams;
  const statusParam = readParam(params, "status") || "open";
  const status = statusParam === "all" ? undefined : statusParam === "open" ? "open" : (REPAIR_STATUSES as readonly string[]).includes(statusParam) ? (statusParam as RepairStatus) : "open";
  const currentFiscalYear = fiscalYearOf(todayBangkok());
  const fiscalYear = Number(readParam(params, "fy")) || currentFiscalYear;
  const range = fiscalYearRange(fiscalYear);

  const [list, summary] = await Promise.all([
    listRepairs({ facilityIds: scopeIds, status, limit: LIST_CAP }),
    summarizeRepairs({ facilityIds: scopeIds, dateFrom: range.start, dateTo: range.end }),
  ]);

  const rows: DataTableRow[] = list.rows.map((row) => {
    const assignee = row.assignedTo || row.vendorName || "-";
    const priorityLabel = REPAIR_PRIORITY_LABELS[row.priority];
    const statusLabel = REPAIR_STATUS_LABELS[row.status];
    const priorityBadge = <StatusBadge tone={REPAIR_PRIORITY_TONES[row.priority]}>{priorityLabel}</StatusBadge>;
    const statusBadge = <StatusBadge tone={REPAIR_STATUS_TONES[row.status]}>{statusLabel}</StatusBadge>;
    const jobLink = <Link href={`/repairs/${row.id}`} className="font-mono text-xs font-semibold text-[var(--primary)] hover:underline">#{row.id}</Link>;
    const assetLink = <Link href={`/assets/${row.assetId}`} className="font-medium hover:underline">{row.assetName}</Link>;
    return {
      id: row.id,
      className: "align-top",
      search: `#${row.id} ${row.assetName} ${row.assetRegistrationNo} ${row.facilityName} ${row.problem} ${row.assignedTo} ${row.vendorName}`,
      filter: { status: statusLabel, priority: priorityLabel, facility: row.facilityName },
      sort: {
        reported: row.reportedAt,
        asset: row.assetName,
        problem: row.problem,
        priority: PRIORITY_RANK[row.priority] ?? 9,
        status: (REPAIR_STATUSES as readonly string[]).indexOf(row.status),
        assignee: row.assignedTo || row.vendorName || null,
        cost: row.cost,
      },
      csv: [row.id, formatThaiDate(row.reportedAt), row.assetName, row.assetRegistrationNo, row.facilityName, row.problem, priorityLabel, statusLabel, assignee, row.cost === null ? "" : row.cost],
      cells: {
        reported: <>{jobLink}<p className="text-xs text-[var(--muted)]">{formatThaiDate(row.reportedAt)}</p></>,
        asset: <>{assetLink}<p className="font-mono text-xs text-[var(--muted)]">{row.assetRegistrationNo} · {row.facilityName}</p></>,
        problem: <p className="line-clamp-2 text-xs text-[var(--muted)]">{row.problem}</p>,
        priority: priorityBadge,
        status: statusBadge,
        assignee: <span className="text-xs">{assignee}</span>,
        cost: <span className="text-xs">{row.cost === null ? "-" : baht(row.cost)}</span>,
      },
      card: (
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {assetLink}
              <p className="font-mono text-xs text-[var(--muted)]">{row.assetRegistrationNo} · {row.facilityName}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">{statusBadge}{priorityBadge}</div>
          </div>
          <p className="line-clamp-2 text-xs text-[var(--muted)]">{row.problem}</p>
          <p className="text-xs text-[var(--muted)]">{jobLink} · แจ้ง {formatThaiDate(row.reportedAt)} · {assignee}{row.cost === null ? "" : ` · ${baht(row.cost)} บาท`}</p>
        </div>
      ),
    };
  });

  const tabs = [
    { key: "open", label: "งานค้าง" },
    ...REPAIR_STATUSES.map((key) => ({ key, label: REPAIR_STATUS_LABELS[key] })),
    { key: "all", label: "ทั้งหมด" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6">
      <div className="relative isolate overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-5 py-5 sm:px-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PhotoBackdrop image="it-storage" fade="left" />
        <div>
          <h1 data-staff-tour="repairs" className="section-title flex items-center gap-2 text-3xl font-semibold"><AppIcon name="wrench" className="h-7 w-7 text-[var(--primary)]" /> งานซ่อมบำรุง</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">แจ้งซ่อม ติดตามสถานะ ค่าใช้จ่าย และทรัพย์สินที่เสียบ่อย</p>
        </div>
        {canManage && (
          <Link href="/repairs/new" data-staff-tour="repairs-new" className="primary-action">
            <AppIcon name="plus" className="h-4 w-4" /> แจ้งซ่อม
          </Link>
        )}
      </div>

      {!list.schemaReady ? (
        <p className="glass-panel rounded-2xl p-6 text-sm text-amber-700">ยังไม่ได้เปิดใช้งานซ่อมบำรุง กรุณาให้ผู้ดูแลระบบรัน database/add_asset_lifecycle.sql</p>
      ) : (
        <>
          <section aria-label={`สรุปปีงบประมาณ ${fiscalYear}`} className="space-y-2">
            <form method="GET" className="flex flex-wrap items-center gap-2 text-xs">
              <input type="hidden" name="status" value={statusParam} />
              <label htmlFor="fy" className="text-[var(--muted)]">สรุปปีงบประมาณ</label>
              <select id="fy" name="fy" defaultValue={fiscalYear} className="filter-control">
                {Array.from({ length: 6 }, (_, i) => currentFiscalYear - i).map((year) => <option key={year} value={year}>{year}</option>)}
              </select>
              <button className="secondary-action action-sm gap-1.5"><AppIcon name="refresh" className="h-4 w-4" /> แสดง</button>
            </form>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: "งานค้าง (ทั้งหมด)", value: String(list.rows.filter((row) => row.status !== "Completed" && row.status !== "Cancelled").length) },
                { label: `แจ้งซ่อมในปี ${fiscalYear}`, value: String(Object.values(summary.byStatus).reduce((a, b) => a + b, 0)) },
                { label: "ซ่อมเสร็จ", value: String(summary.completedCount) },
                { label: "เวลาเฉลี่ยจนซ่อมเสร็จ", value: summary.averageDaysToComplete === null ? "-" : `${summary.averageDaysToComplete} วัน` },
                { label: "ค่าใช้จ่ายรวม (บาท)", value: baht(summary.totalCost) },
              ].map((kpi, index) => (
                <div key={kpi.label} className="glass-panel relative isolate overflow-hidden rounded-2xl p-4">
                  <PhotoBackdrop image={index % 2 ? "office-desk" : "it-storage"} opacity="opacity-[0.08]" fade="left" />
                  <p className="text-xs text-[var(--muted)]">{kpi.label}</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums">{kpi.value}</p>
                </div>
              ))}
            </div>
          </section>

          {summary.frequentAssets.length > 0 && (
            <section className="glass-panel rounded-2xl p-5">
              <h2 className="font-semibold">ทรัพย์สินที่ซ่อมบ่อย (ปี {fiscalYear})</h2>
              <ul className="mt-3 divide-y divide-black/5 text-sm">
                {summary.frequentAssets.map((item) => (
                  <li key={item.assetId} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/assets/${item.assetId}`} className="hover:underline">{item.assetName} <span className="font-mono text-xs text-[var(--muted)]">{item.assetRegistrationNo}</span></Link>
                    <span className="whitespace-nowrap text-xs text-[var(--muted)]">{item.count} ครั้ง · {baht(item.cost)} บาท</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <nav aria-label="กรองสถานะงานซ่อม" className="flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <Link
                key={tab.key}
                href={`/repairs?status=${tab.key}&fy=${fiscalYear}`}
                aria-current={statusParam === tab.key ? "page" : undefined}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition ${statusParam === tab.key ? "bg-[var(--primary)] text-white" : "bg-white/70 text-[var(--muted)] hover:bg-white hover:text-[var(--foreground)]"}`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>

          {list.rows.length === 0 ? (
            <section className="glass-panel relative isolate overflow-hidden rounded-2xl p-10">
              <PhotoBackdrop image="it-storage" fade="bottom" />
              {statusParam === "all" ? (
                <EmptyHint
                  icon="wrench"
                  title="ยังไม่มีงานซ่อมในขอบเขตของคุณ"
                  description={canManage
                    ? "แจ้งซ่อมได้จากปุ่ม แจ้งซ่อม ด้านบน หรือเปิดหน้ารายละเอียดครุภัณฑ์ (ค้นหาในรายการทรัพย์สิน หรือสแกน QR บนสติกเกอร์) แล้วกด แจ้งซ่อม"
                    : "งานซ่อมจะแสดงที่นี่เมื่อเจ้าหน้าที่ของหน่วยงานแจ้งซ่อมจากหน้ารายละเอียดครุภัณฑ์"}
                  actions={canManage ? [
                    { href: "/repairs/new", label: "แจ้งซ่อม", icon: "plus", primary: true },
                    { href: "/assets", label: "ไปที่รายการทรัพย์สิน", icon: "package" },
                    { href: "/scan", label: "สแกน QR", icon: "qr" },
                  ] : []}
                />
              ) : (
                <EmptyHint
                  icon="wrench"
                  title={`ไม่มีงานซ่อมในสถานะ “${tabs.find((tab) => tab.key === statusParam)?.label ?? statusParam}”`}
                  description="ลองเลือกแท็บ ทั้งหมด เพื่อดูงานซ่อมทุกสถานะ"
                  actions={[{ href: `/repairs?status=all&fy=${fiscalYear}`, label: "ดูงานซ่อมทั้งหมด", icon: "eye" }]}
                />
              )}
            </section>
          ) : (
            <section aria-label="รายการงานซ่อม" className="flex flex-col gap-2">
              <DataTable
                caption="รายการงานซ่อมบำรุง"
                columns={COLUMNS}
                rows={rows}
                numbered
                searchPlaceholder="ค้นหาเลขที่งาน ทรัพย์สิน เลขทะเบียน หน่วยงาน ปัญหา หรือผู้รับผิดชอบ"
                filters={[
                  { id: "status", label: "สถานะ" },
                  { id: "priority", label: "ความเร่งด่วน" },
                  { id: "facility", label: "หน่วยงาน", searchable: true },
                ]}
                csvName="งานซ่อมบำรุง-ATACS"
                csvHeaders={CSV_HEADERS}
                emptyText={<EmptyHint icon="search" title="ไม่พบงานซ่อมที่ตรงกับคำค้นหาหรือตัวกรอง" description="ลองลบคำค้นหา หรือกด ล้างตัวกรอง เพื่อดูงานซ่อมทั้งหมดในแท็บนี้" />}
              />
              {list.rows.length >= LIST_CAP && (
                <p className="px-1 text-xs text-amber-700">แสดง {LIST_CAP.toLocaleString("th-TH")} รายการล่าสุด กรุณาเลือกสถานะเพื่อจำกัดรายการ</p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
