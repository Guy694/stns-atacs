import Link from "next/link";
import { redirect } from "next/navigation";

import { FacilitySelect } from "@/app/_components/ui/facility-select";
import { StatusBadge } from "@/app/_components/ui/status-badge";
import { listAgentDevices } from "@/lib/agent";
import {
  HEALTH_ISSUE_LABELS,
  SEVERITY_LABELS,
  SEVERITY_RANK,
  summarizeAgentMonitor,
  type HealthIssueCode,
  type HealthSeverity,
} from "@/lib/agent-health";
import {
  agentConnectionState,
  agentOfflineThresholdMinutes,
  CONNECTION_LABELS,
  isAgentOutdated,
  isConnectionState,
  isOsFamilyKey,
  percentOf,
  osFamilyLabel,
  summarizeAgentFleet,
} from "@/lib/agent-monitor-summary";
import { AGENT_LATEST_VERSION } from "@/lib/agent-payload";
import { AGENT_LIFECYCLE_LABELS } from "@/lib/agent-uninstall";
import { getCurrentUser } from "@/lib/auth";
import { listAllFacilitiesForSelect, listAssetsByIds } from "@/lib/assets";
import { AppIcon } from "@/app/_components/ui/icon";
import { EmptyHint } from "@/app/_components/ui/empty-hint";
import { withBasePath } from "@/lib/base-path";
import { fiscalYearOf } from "@/lib/asset-valuation";
import { buildComputerProcurementReport, PROCUREMENT_DECISION_LABELS, PROCUREMENT_REASON_LABELS, type ProcurementReason } from "@/lib/computer-procurement";
import { todayBangkok } from "@/lib/local-date";
import { DEFAULT_REPLACEMENT_RULES, repairWindowStart } from "@/lib/replacement-plan";
import { getRepairStats } from "@/lib/replacement-plan-db";
import { formatThaiDateTime } from "@/lib/date-format";
import { getFacilityScopeId } from "@/lib/facility-scope";
import { hasPermission } from "@/lib/role-permissions";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";

import { filterMonitorRows, normalizeLevelFilter, normalizeSeverityFilter, type LevelFilter } from "@/lib/agent-monitor-filter";
import { healthMix } from "@/lib/agent-monitor-overview";
import { isMissingSchemaError } from "@/lib/schema-errors";

import { formatRelativeThai } from "@/app/(main)/admin/settings/agent/_components/relative-time";

import { FleetDashboard } from "./_components/fleet-dashboard";
import { HEALTH_COLORS } from "./_components/palette";
import { SegmentBar } from "./_components/segment-bar";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const nf = new Intl.NumberFormat("th-TH");
const n = (value: number) => nf.format(value);

const SEVERITY_STYLE: Record<HealthSeverity | "ok", { icon: "warning" | "info" | "check"; ring: string; label: string }> = {
  critical: { icon: "warning", ring: "bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)] ring-[var(--state-danger-border)]", label: "วิกฤต" },
  warning: { icon: "warning", ring: "bg-[var(--state-warning-bg)] text-[var(--state-warning-fg)] ring-[var(--state-warning-border)]", label: "ควรแก้ไข" },
  info: { icon: "info", ring: "bg-[var(--state-info-bg)] text-[var(--state-info-fg)] ring-[var(--state-info-border)]", label: "แจ้งให้ทราบ" },
  ok: { icon: "check", ring: "bg-[var(--state-success-bg)] text-[var(--state-success-fg)] ring-[var(--state-success-border)]", label: "ปกติ" },
};
const PILL: Record<HealthSeverity, string> = {
  critical: "bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)]",
  warning: "bg-[var(--state-warning-bg)] text-[var(--state-warning-fg)]",
  info: "bg-[var(--state-info-bg)] text-[var(--state-info-fg)]",
};
const SEVERITY_TABS = [
  { key: "", label: "ทุกเครื่อง" },
  { key: "issues", label: "มีปัญหา" },
  { key: "warning", label: "วิกฤต + ควรแก้ไข" },
  { key: "critical", label: "วิกฤต" },
] as const;
const LEVEL_LABELS: Record<Exclude<LevelFilter, "">, string> = { critical: "วิกฤต", warning: "ควรแก้ไข", info: "แจ้งให้ทราบ", ok: "ปกติ" };
const ISSUES_SHOWN = 3;

const COLUMNS: DataTableColumn[] = [
  { id: "status", header: <span className="sr-only">สถานะ</span>, label: "สถานะ", sortable: false, className: "w-14" },
  { id: "device", header: "เครื่อง", className: "min-w-64" },
  { id: "disk", header: "ไดรฟ์ระบบ", firstDesc: true },
  { id: "issues", header: "ปัญหาที่พบ", firstDesc: true, className: "min-w-72" },
  { id: "lastSeen", header: "การเชื่อมต่อ", firstDesc: true, className: "whitespace-nowrap" },
];

function DiskBar({ volume }: { volume: { mount: string; totalGb: number; freeGb: number } | null }) {
  if (!volume || volume.totalGb <= 0) return <span className="text-xs text-[var(--muted)]">ไม่มีข้อมูล</span>;
  const usedPercent = Math.min(100, Math.max(0, 100 - (volume.freeGb / volume.totalGb) * 100));
  const color = usedPercent >= 95 ? HEALTH_COLORS.critical : usedPercent >= 90 ? HEALTH_COLORS.warning : HEALTH_COLORS.primaryLight;
  return (
    <div className="w-36">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-[var(--foreground)]">{volume.mount}</span>
        <span className={`tabular-nums ${usedPercent >= 90 ? "font-semibold text-[var(--state-danger-fg)]" : "text-[var(--muted)]"}`}>{usedPercent.toFixed(0)}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`ใช้ไป ${usedPercent.toFixed(0)}% ว่าง ${volume.freeGb.toLocaleString("th-TH", { maximumFractionDigits: 1 })} GB`}>
        <div className="h-full rounded-full" style={{ width: `${usedPercent}%`, background: color }} />
      </div>
      <p className="mt-1 text-[11px] tabular-nums text-[var(--muted)]">
        ว่าง {volume.freeGb.toLocaleString("th-TH", { maximumFractionDigits: 1 })} / {volume.totalGb.toLocaleString("th-TH", { maximumFractionDigits: 0 })} GB
      </p>
    </div>
  );
}

/** Small removable chip for an active filter. */
function FilterChip({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[var(--primary-soft-strong)] bg-[var(--primary-soft)] pl-2.5 pr-1.5 text-xs font-medium text-[var(--primary-text)] hover:bg-[var(--primary-soft-strong)]"
    >
      {label}
      <AppIcon name="close" size={13} />
      <span className="sr-only">ล้างตัวกรองนี้</span>
    </Link>
  );
}

export default async function AgentMonitorPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const allowed = user.role === "admin" || (await hasPermission(user.role, "agent.manage"));
  if (!allowed || user.role === "viewer") redirect("/dashboard");

  const facilityScopeId = getFacilityScopeId(user);
  if (facilityScopeId === null) redirect("/profile");

  const params = await searchParams;
  const requestedFacility = Number(one(params.facility)) || 0;
  // เจ้าหน้าที่เห็นเฉพาะหน่วยงานตัวเองเสมอ ตัวกรองหน่วยงานใช้ได้เฉพาะผู้ดูแลระบบ
  const facilityId = facilityScopeId ?? (requestedFacility > 0 ? requestedFacility : undefined);
  // ค่าเริ่มต้นแสดงทุกเครื่อง (เดิมซ่อนเครื่องที่ปกติ ทำให้หน้าว่างเมื่อทุกเครื่องปกติ)
  const severity = normalizeSeverityFilter(one(params.severity));
  const level = normalizeLevelFilter(one(params.level));
  const issue = one(params.issue) as HealthIssueCode | "";
  const query = one(params.q).trim().toLowerCase().slice(0, 100);
  const osParam = one(params.os);
  const os = isOsFamilyKey(osParam) ? osParam : "";
  const connParam = one(params.conn);
  const conn = isConnectionState(connParam) ? connParam : "";

  let devices: Awaited<ReturnType<typeof listAgentDevices>> = [];
  let dbError = "";
  try {
    devices = await listAgentDevices(facilityId ? { facilityId } : undefined);
  } catch (error) {
    console.error("[agent-monitor] listAgentDevices failed", error);
    dbError = isMissingSchemaError(error)
      ? "ยังไม่พบตาราง Agent กรุณารัน database/agent_inventory.sql"
      : "โหลดรายการเครื่องไม่สำเร็จ (ฐานข้อมูลไม่ตอบสนอง) กรุณารีเฟรชหน้านี้อีกครั้ง";
  }
  const facilities = facilityScopeId ? [] : await listAllFacilitiesForSelect();
  const now = new Date();
  const summary = summarizeAgentMonitor(devices, now);
  const offlineMinutes = agentOfflineThresholdMinutes(process.env.AGENT_OFFLINE_MINUTES);
  // ส่งทุกเครื่อง: เครื่องที่ถอนการติดตั้ง/ลบออกจากระบบแล้วไม่นับใน KPI แต่แสดงเป็นจำนวนแยก (fleet.retired)
  const fleet = summarizeAgentFleet(devices, { now, latestVersion: AGENT_LATEST_VERSION, offlineMinutes });
  const connectionOf = new Map(summary.rows.map((row) => [row.device.id, agentConnectionState(row.device, now, offlineMinutes)]));

  // รายงานประกอบการพิจารณาจัดซื้อ: สเปกจาก Agent + ทะเบียนครุภัณฑ์ที่ผูกไว้ (อายุ ค่าเสื่อม ประวัติซ่อม)
  let procurement: ReturnType<typeof buildComputerProcurementReport> | null = null;
  if (!dbError && summary.total > 0) {
    try {
      const today = todayBangkok();
      const linkedIds = [...new Set(devices.map((device) => device.linkedAssetId).filter((id): id is number => Boolean(id)))];
      const [linkedAssets, repairStats] = await Promise.all([
        listAssetsByIds(linkedIds),
        getRepairStats(repairWindowStart(today, DEFAULT_REPLACEMENT_RULES.repairWindowYears), facilityId ? [facilityId] : undefined),
      ]);
      const assetsById = new Map(linkedAssets.map((asset) => [asset.id, { ...asset, subtypeName: asset.extensions[asset.assetClass]?.subtypeName }]));
      procurement = buildComputerProcurementReport(devices, assetsById, repairStats, today);
    } catch (error) {
      console.error("[agent-monitor] procurement summary failed", error);
    }
  }
  const procurementHref = withBasePath(`/api/export/computer-procurement/${facilityId && !facilityScopeId ? `?facility=${facilityId}` : ""}`);
  const topReasons = procurement
    ? (Object.entries(procurement.reasonCounts) as [ProcurementReason, number][]).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]).slice(0, 6)
    : [];

  const baseFilters: Omit<Parameters<typeof filterMonitorRows>[1], "severity"> = { connectionOf, issue, conn, os, query, level };
  const visibleRows = filterMonitorRows(summary.rows, { ...baseFilters, severity });
  // Count per severity tab with every other active filter applied, so the numbers match what the tab shows.
  const tabCounts = Object.fromEntries(SEVERITY_TABS.map((tab) => [tab.key, filterMonitorRows(summary.rows, { ...baseFilters, severity: tab.key }).length]));
  const mix = healthMix(summary.rows);

  const linkWith = (patch: Record<string, string>) => {
    const next = new URLSearchParams();
    const merged = { facility: facilityScopeId ? "" : String(facilityId ?? ""), severity, level, issue, q: query, os, conn, ...patch };
    for (const [key, value] of Object.entries(merged)) if (value) next.set(key, value);
    const text = next.toString();
    return text ? `/agent-monitor?${text}` : "/agent-monitor";
  };
  const nowMs = now.getTime();
  const activeChips = [
    level && { key: "level", label: `ระดับ: ${LEVEL_LABELS[level]}`, href: linkWith({ level: "", page: "" }) },
    issue && { key: "issue", label: `ปัญหา: ${HEALTH_ISSUE_LABELS[issue] ?? issue}`, href: linkWith({ issue: "", page: "" }) },
    os && { key: "os", label: osFamilyLabel(os), href: linkWith({ os: "", page: "" }) },
    conn && { key: "conn", label: CONNECTION_LABELS[conn], href: linkWith({ conn: "", page: "" }) },
  ].filter(Boolean) as { key: string; label: string; href: string }[];
  const connectionColor = (state: string) => (state === "online" ? "text-[var(--state-success-fg)]" : state === "offline" ? "text-[var(--state-danger-fg)]" : "text-[var(--muted)]");
  const connectionDot = (state: string) => (state === "online" ? HEALTH_COLORS.ok : state === "offline" ? HEALTH_COLORS.offline : HEALTH_COLORS.never);
  const tableRows: DataTableRow[] = visibleRows.map((row) => {
    const device = row.device;
    const state = connectionOf.get(device.id) ?? "never";
    const style = SEVERITY_STYLE[row.worst ?? "ok"];
    const extra = row.issues.length - ISSUES_SHOWN;
    const outdated = isAgentOutdated(device.agentVersion, AGENT_LATEST_VERSION);
    const hostname = device.hostname ?? `Device #${device.id}`;
    const usedPercent = row.volume && row.volume.totalGb > 0 ? 100 - (row.volume.freeGb / row.volume.totalGb) * 100 : null;
    const ram = device.ramMb ? `RAM ${(device.ramMb / 1024).toFixed(0)} GB` : "";
    const lastSeenText = formatRelativeThai(device.lastSeenAt, nowMs);
    const issueItem = (item: (typeof row.issues)[number], key: string) => (
      <li key={key} className="flex items-start gap-2">
        <span className={`mt-px shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${PILL[item.severity]}`}>{SEVERITY_LABELS[item.severity]}</span>
        <span className="min-w-0">
          <span className="font-medium text-[var(--foreground)]">{item.title}</span>
          <span className="block text-xs leading-snug text-[var(--muted)]">{item.detail}</span>
        </span>
      </li>
    );
    const statusIcon = (extraClass = "") => (
      <span className={`grid h-8 w-8 place-items-center rounded-full ring-1 ${style.ring} ${extraClass}`} title={style.label}>
        <AppIcon name={style.icon} size={16} />
        <span className="sr-only">{style.label}</span>
      </span>
    );
    return {
      id: device.id,
      className: "align-top",
      search: [hostname, device.linkedAssetRegistrationNo, device.facilityName, device.currentUser, device.manufacturerModel, device.operatingSystem, device.agentVersion].filter(Boolean).join(" "),
      filter: { level: style.label, conn: CONNECTION_LABELS[state], facility: device.facilityName },
      sort: {
        device: hostname,
        disk: usedPercent,
        issues: (row.worst ? SEVERITY_RANK[row.worst] : 0) * 1000 + row.issues.length,
        lastSeen: device.lastSeenAt,
      },
      csv: [
        hostname,
        device.linkedAssetRegistrationNo ?? "",
        device.facilityName ?? "",
        device.manufacturerModel ?? "",
        device.operatingSystem ?? "",
        device.currentUser ?? "",
        ram,
        row.volume && usedPercent !== null ? `${row.volume.mount} ใช้ไป ${usedPercent.toFixed(0)}%` : "",
        style.label,
        row.issues.map((item) => `${SEVERITY_LABELS[item.severity]}: ${item.title}`).join("; "),
        CONNECTION_LABELS[state],
        device.lastSeenAt ? formatThaiDateTime(device.lastSeenAt) : "",
        device.agentVersion ?? "",
      ],
      cells: {
        status: statusIcon(),
        device: (
          <>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold text-[var(--foreground)]">{hostname}</span>
              {device.linkedAssetId && (
                <Link href={`/assets/${device.linkedAssetId}`} className="rounded-md bg-[var(--primary-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary-text)] hover:underline">
                  {device.linkedAssetRegistrationNo ?? "ดูทะเบียน"}
                </Link>
              )}
              {device.uninstallRequestedAt && (
                <StatusBadge tone="warning" className="text-[10px]">{AGENT_LIFECYCLE_LABELS["uninstall-pending"]}</StatusBadge>
              )}
            </p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">{[device.manufacturerModel, device.operatingSystem].filter(Boolean).join(" · ") || "-"}</p>
            <p className="text-xs text-[var(--muted)]">
              {[device.facilityName, device.currentUser && `ผู้ใช้ ${device.currentUser}`, ram].filter(Boolean).join(" · ")}
            </p>
          </>
        ),
        disk: <DiskBar volume={row.volume} />,
        issues:
          row.issues.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--state-success-fg)]"><AppIcon name="check" size={15} /> ไม่พบปัญหา</span>
          ) : (
            <>
              <ul className="space-y-2">{row.issues.slice(0, ISSUES_SHOWN).map((item, i) => issueItem(item, `${item.code}-${i}`))}</ul>
              {extra > 0 && (
                <details className="group mt-2">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-[var(--primary-text)] hover:underline">
                    <AppIcon name="chevron-down" size={13} className="transition-transform group-open:rotate-180" /> อีก {n(extra)} รายการ
                  </summary>
                  <ul className="mt-2 space-y-2">{row.issues.slice(ISSUES_SHOWN).map((item, i) => issueItem(item, `${item.code}-x${i}`))}</ul>
                </details>
              )}
            </>
          ),
        lastSeen: (
          <span className="block text-xs">
            <span className={`inline-flex items-center gap-1.5 font-medium ${connectionColor(state)}`}>
              <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: connectionDot(state) }} />
              {CONNECTION_LABELS[state]}
            </span>
            <span className="mt-1 block text-[var(--foreground)]" title={device.lastSeenAt ? formatThaiDateTime(device.lastSeenAt) : undefined}>
              {lastSeenText}
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[var(--muted)]">
              Agent {device.agentVersion ?? "-"}
              {outdated && <span className="rounded bg-[var(--state-warning-bg)] px-1 text-[10px] font-semibold text-[var(--state-warning-fg)]">รุ่นเก่า</span>}
            </span>
          </span>
        ),
      },
      card: (
        <div className="flex items-start gap-3">
          {statusIcon("shrink-0")}
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate font-semibold text-[var(--foreground)]">{hostname}</span>
              <span className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium ${connectionColor(state)}`}>
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ background: connectionDot(state) }} />
                {lastSeenText}
              </span>
            </div>
            <p className="truncate text-xs text-[var(--muted)]">{[device.facilityName, device.operatingSystem].filter(Boolean).join(" · ")}</p>
            {row.issues.length === 0 ? (
              <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-[var(--state-success-fg)]"><AppIcon name="check" size={13} /> ไม่พบปัญหา</p>
            ) : (
              <ul className="mt-2 space-y-1">
                {row.issues.slice(0, ISSUES_SHOWN).map((item, i) => (
                  <li key={`${item.code}-${i}`} className="flex items-start gap-1.5 text-xs">
                    <span className={`shrink-0 whitespace-nowrap rounded px-1 py-px text-[10px] font-semibold ${PILL[item.severity]}`}>{SEVERITY_LABELS[item.severity]}</span>
                    <span className="text-[var(--foreground)]">{item.title}</span>
                  </li>
                ))}
                {row.issues.length > ISSUES_SHOWN && <li className="text-xs text-[var(--muted)]">และอีก {n(row.issues.length - ISSUES_SHOWN)} รายการ</li>}
              </ul>
            )}
            {row.volume && row.volume.totalGb > 0 && <div className="mt-2.5"><DiskBar volume={row.volume} /></div>}
            {device.linkedAssetId && (
              <Link href={`/assets/${device.linkedAssetId}`} className="mt-2 inline-flex min-h-8 items-center text-xs font-semibold text-[var(--primary-text)] hover:underline">
                ทะเบียน {device.linkedAssetRegistrationNo ?? ""} ›
              </Link>
            )}
          </div>
        </div>
      ),
    };
  });
  const hasFilters = activeChips.length > 0 || Boolean(query) || Boolean(severity) || Boolean(facilityId && !facilityScopeId);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 data-staff-tour="health" className="section-title text-3xl font-semibold">สุขภาพเครื่องคอมพิวเตอร์</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[var(--muted)]">
            ข้อมูลจาก ATACS Agent ที่ติดตั้งในเครื่อง ส่งทุก 4 ชั่วโมงและทุกครั้งที่เปิดเครื่อง
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
            <AppIcon name="refresh" size={13} /> ข้อมูล ณ {formatThaiDateTime(now)}
          </span>
          <Link href="/agent-download" className="secondary-action action-sm gap-1.5">
            <AppIcon name="download" size={15} /> ดาวน์โหลด Agent
          </Link>
        </div>
      </header>

      {dbError && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--state-warning-border)] bg-[var(--state-warning-bg)] px-4 py-3 text-sm text-[var(--state-warning-fg)]">
          <AppIcon name="warning" size={16} className="mt-0.5 shrink-0" /> {dbError}
        </p>
      )}

      {!dbError && summary.total === 0 ? (
        <section className="flex flex-col items-center rounded-2xl border border-[var(--line)] bg-white px-5 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
            <AppIcon name="monitor" size={26} />
          </span>
          <h2 className="mt-4 text-lg font-semibold">ยังไม่มีเครื่องที่ติดตั้ง Agent{facilityId && !facilityScopeId ? " ในหน่วยงานนี้" : ""}</h2>
          <p className="mt-1 max-w-md text-sm text-[var(--muted)]">
            ติดตั้ง ATACS Agent ในเครื่องคอมพิวเตอร์ของหน่วยงาน แล้วสถานะดิสก์ แอนตี้ไวรัส Windows Update และการ Activate จะแสดงที่หน้านี้
          </p>
          <Link href="/agent-download" className="primary-action mt-5 gap-2">
            <AppIcon name="download" size={16} /> ดาวน์โหลด Agent
          </Link>
        </section>
      ) : summary.total > 0 ? (
        <FleetDashboard
          fleet={fleet}
          mix={mix}
          issueCounts={summary.issueCounts}
          latestVersion={AGENT_LATEST_VERSION}
          offlineMinutes={offlineMinutes}
          activeOs={os}
          activeConnection={conn}
          activeLevel={level}
          activeIssue={issue}
          showFacilities={!facilityScopeId && !facilityId}
          linkWith={linkWith}
        />
      ) : null}

      {summary.total > 0 && summary.withHealthData < summary.total && (
        <p className="flex items-start gap-2 rounded-xl border border-[var(--state-info-border)] bg-[var(--state-info-bg)] px-4 py-3 text-sm text-[var(--state-info-fg)]">
          <AppIcon name="info" size={16} className="mt-0.5 shrink-0" />
          <span>
            {n(summary.total - summary.withHealthData)} เครื่องยังใช้ Agent รุ่นเก่า จึงตรวจได้เฉพาะพื้นที่ดิสก์รวม รุ่น OS และ RAM —
            ติดตั้ง Agent ใหม่เพื่อดูไดรฟ์รายตัว สถานะฮาร์ดดิสก์ แอนตี้ไวรัส Windows Update และการ Activate
          </span>
        </p>
      )}

      {summary.total > 0 && (
        <section id="devices" data-staff-tour="health-devices" aria-labelledby="devices-heading" className="scroll-mt-24 overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
          <div className="flex flex-col gap-3 border-b border-[var(--line)] px-4 pb-3 pt-4 sm:px-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="devices-heading" className="text-base font-semibold text-[var(--foreground)]">
                รายการเครื่อง <span className="text-sm font-normal text-[var(--muted)]">· แสดง {n(visibleRows.length)} จาก {n(summary.total)} เครื่อง</span>
              </h2>
              <p className="text-xs text-[var(--muted)]">เรียงจากปัญหาหนักที่สุด</p>
            </div>

            <nav aria-label="กรองตามระดับปัญหา" className="-mx-1 flex gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none]">
              {SEVERITY_TABS.map((tab) => {
                const active = severity === tab.key;
                return (
                  <Link
                    key={tab.key || "all"}
                    href={`${linkWith({ severity: tab.key, page: "" })}#devices`}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm transition-colors ${
                      active ? "bg-[var(--primary)] font-semibold text-white" : "text-[var(--muted)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)]"
                    }`}
                  >
                    {tab.label}
                    <span className={`rounded-md px-1.5 text-xs tabular-nums ${active ? "bg-white/20" : "bg-slate-100 text-[var(--foreground)]"}`}>{n(tabCounts[tab.key] ?? 0)}</span>
                  </Link>
                );
              })}
            </nav>

            <form method="GET" action="#devices" className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-[220px] flex-1">
                <span className="sr-only">ค้นหาเครื่อง</span>
                <AppIcon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                <input name="q" defaultValue={query} placeholder="ค้นหาชื่อเครื่อง ผู้ใช้ เลขทะเบียน รุ่น" className="filter-control w-full" style={{ paddingLeft: "2.25rem" }} />
              </label>
              {!facilityScopeId && (
                <FacilitySelect
                  id="monitor-facility"
                  name="facility"
                  aria-label="หน่วยงาน"
                  emptyLabel="ทุกหน่วยงาน"
                  defaultValue={String(facilityId ?? "")}
                  className="w-full sm:w-64"
                  facilities={facilities.map((facility) => ({ id: facility.id, name: facility.facility_name, typecode: facility.typecode, districtName: facility.district_name }))}
                />
              )}
              {severity && <input type="hidden" name="severity" value={severity} />}
              {level && <input type="hidden" name="level" value={level} />}
              {issue && <input type="hidden" name="issue" value={issue} />}
              {os && <input type="hidden" name="os" value={os} />}
              {conn && <input type="hidden" name="conn" value={conn} />}
              <button type="submit" className="primary-action action-sm">ค้นหา</button>
              {hasFilters && (
                <Link href="/agent-monitor#devices" className="inline-flex min-h-9 items-center px-2 text-sm text-[var(--muted)] hover:text-[var(--primary-text)] hover:underline">
                  ล้างทั้งหมด
                </Link>
              )}
            </form>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[var(--muted)]">ตัวกรอง:</span>
                {activeChips.map((chip) => <FilterChip key={chip.key} href={`${chip.href}#devices`} label={chip.label} />)}
              </div>
            )}
          </div>

          {visibleRows.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm font-medium text-[var(--foreground)]">ไม่พบเครื่องตามเงื่อนไขที่เลือก</p>
              <Link href="/agent-monitor#devices" className="mt-1 inline-block text-sm font-medium text-[var(--primary-text)] hover:underline">แสดงทุกเครื่อง</Link>
            </div>
          ) : (
            <DataTable
              caption="รายการเครื่องคอมพิวเตอร์ที่ติดตั้ง Agent"
              columns={COLUMNS}
              rows={tableRows}
              bare
              searchPlaceholder="ค้นหาในรายการ: ชื่อเครื่อง ผู้ใช้ เลขทะเบียน รุ่น"
              filters={[
                { id: "level", label: "ระดับปัญหา" },
                { id: "conn", label: "การเชื่อมต่อ" },
                ...(facilityScopeId ? [] : [{ id: "facility", label: "หน่วยงาน", searchable: true }]),
              ]}
              csvName="สุขภาพเครื่องคอมพิวเตอร์-ATACS"
              csvHeaders={["ชื่อเครื่อง", "เลขทะเบียน", "หน่วยงาน", "รุ่นเครื่อง", "ระบบปฏิบัติการ", "ผู้ใช้", "RAM", "ไดรฟ์ระบบ", "ระดับ", "ปัญหาที่พบ", "การเชื่อมต่อ", "ติดต่อล่าสุด", "รุ่น Agent"]}
              emptyText={<EmptyHint icon="search" title="ไม่พบเครื่องที่ตรงกับคำค้นหาหรือตัวกรองในตาราง" description="ลองลบคำค้นหา หรือกด ล้างตัวกรอง ในแถบของตาราง" />}
              pageSize={25}
            />
          )}
        </section>
      )}

      {procurement && (
        <section className="rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-6" aria-labelledby="procurement-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="procurement-heading" className="text-base font-semibold text-[var(--foreground)]">
                ข้อเสนอการจัดซื้อคอมพิวเตอร์ ปีงบประมาณ {fiscalYearOf(todayBangkok()) + 1}
              </h2>
              <p className="mt-0.5 max-w-3xl text-xs text-[var(--muted)]">
                ประเมินจากสเปกจริง (CPU รองรับ Windows 11, RAM, SSD/HDD, สถานะดิสก์, ระบบปฏิบัติการ) ร่วมกับอายุและประวัติซ่อมในทะเบียน — ข้อเสนอเบื้องต้นให้คณะกรรมการพิจารณา
              </p>
            </div>
            <a href={procurementHref} className="secondary-action action-sm shrink-0 gap-1.5">
              <AppIcon name="download" size={15} /> ดาวน์โหลด Excel
            </a>
          </div>
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <SegmentBar
              size="lg"
              title="ผลการประเมิน"
              caption={`${n(procurement.total)} เครื่อง`}
              segments={[
                { key: "replace", label: PROCUREMENT_DECISION_LABELS.replace, count: procurement.counts.replace, color: HEALTH_COLORS.critical },
                { key: "upgrade", label: PROCUREMENT_DECISION_LABELS.upgrade, count: procurement.counts.upgrade, color: HEALTH_COLORS.warning },
                { key: "keep", label: PROCUREMENT_DECISION_LABELS.keep, count: procurement.counts.keep, color: HEALTH_COLORS.ok },
              ]}
            />
            <div className="flex items-center gap-4 rounded-xl bg-slate-50 px-4 py-3">
              <span className="text-3xl font-semibold tabular-nums text-[var(--foreground)]">{n(procurement.win11Ready)}</span>
              <span className="text-sm text-[var(--muted)]">
                เครื่องพร้อม Windows 11
                <span className="block text-xs">จาก {n(procurement.total)} เครื่อง ({percentOf(procurement.win11Ready, procurement.total)}%)</span>
              </span>
            </div>
          </div>
          {topReasons.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs font-semibold text-[var(--muted)]">เหตุผลหลัก</h3>
              <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {topReasons.map(([reason, count]) => (
                  <li key={reason} className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-[var(--foreground)]">
                    {PROCUREMENT_REASON_LABELS[reason]} <span className="font-semibold tabular-nums">{n(count)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {procurement.unlinked > 0 && (
            <p className="mt-4 flex items-start gap-1.5 text-xs text-[var(--state-warning-fg)]">
              <AppIcon name="info" size={14} className="mt-px shrink-0" />
              {n(procurement.unlinked)} เครื่องยังไม่ได้ผูกกับทะเบียนครุภัณฑ์ จึงประเมินจากสเปกอย่างเดียว (ไม่มีอายุ ค่าเสื่อม และประวัติซ่อม)
            </p>
          )}
        </section>
      )}

      {fleet.retired > 0 && (
        <p className="text-xs text-[var(--muted)]">
          ไม่นับ {n(fleet.retired)} เครื่องที่ถอนการติดตั้งหรือลบออกจากระบบแล้ว
          {fleet.uninstallPending > 0 ? ` · รอถอนการติดตั้ง ${n(fleet.uninstallPending)} เครื่อง (ยังนับรวม)` : ""}
          {" "}— จัดการได้ที่ <Link href="/admin/settings/agent" className="font-medium text-[var(--primary-text)] hover:underline">ตั้งค่าระบบ › Agent</Link>
        </p>
      )}
    </div>
  );
}
