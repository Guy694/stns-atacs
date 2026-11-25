import Link from "next/link";

import { AppIcon } from "@/app/_components/ui/icon";
import { healthHeadline, type HealthMix } from "@/lib/agent-monitor-overview";
import type { LevelFilter } from "@/lib/agent-monitor-filter";
import type { HealthIssueCode } from "@/lib/agent-health";
import { percentOf, type AgentConnectionState, type AgentFleetSummary, type OsFamilyKey } from "@/lib/agent-monitor-summary";

import { HEALTH_COLORS as C } from "./palette";
import { SegmentBar, type Segment } from "./segment-bar";

const numberFormat = new Intl.NumberFormat("th-TH");
const n = (value: number) => numberFormat.format(value);

type LinkWith = (patch: Record<string, string>) => string;

export function thresholdLabel(minutes: number) {
  return minutes % 60 === 0 ? `${n(minutes / 60)} ชั่วโมง` : `${n(minutes)} นาที`;
}

const HEADLINE_COLOR = {
  danger: "text-[var(--state-danger-fg)]",
  warning: "text-[var(--state-warning-fg)]",
  success: "text-[var(--state-success-fg)]",
  neutral: "text-[var(--foreground)]",
} as const;

const OS_COLORS: Record<string, string> = { "windows-11": C.primary, "windows-10": C.primaryLight, linux: C.teal, unknown: C.muted };

type IssueCount = { code: HealthIssueCode; label: string; critical: number; warning: number; info: number; total: number };

/** Clear-filter link shown in a panel header while one of its filters is active. */
function ClearLink({ href }: { href: string }) {
  return (
    <Link href={href} className="inline-flex min-h-7 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-[var(--primary-text)] hover:bg-[var(--primary-soft)]">
      <AppIcon name="close" size={13} /> ล้างตัวกรอง
    </Link>
  );
}

export function FleetDashboard({
  fleet,
  mix,
  issueCounts,
  latestVersion,
  offlineMinutes,
  activeOs,
  activeConnection,
  activeLevel,
  activeIssue,
  showFacilities,
  linkWith,
}: {
  fleet: AgentFleetSummary;
  mix: HealthMix;
  issueCounts: IssueCount[];
  latestVersion: string;
  offlineMinutes: number;
  activeOs: OsFamilyKey | "";
  activeConnection: AgentConnectionState | "";
  activeLevel: LevelFilter;
  activeIssue: HealthIssueCode | "";
  showFacilities: boolean;
  linkWith: LinkWith;
}) {
  const { total, connection } = fleet;
  const offlineTotal = connection.offline + connection.never;
  const headline = healthHeadline(mix);
  const toTable = { page: "", severity: "" };

  const levelSegment = (key: Exclude<LevelFilter, "">, label: string, count: number, color: string): Segment => ({
    key,
    label,
    count,
    color,
    active: activeLevel === key,
    href: `${linkWith({ ...toTable, level: activeLevel === key ? "" : key })}#devices`,
  });

  const osSegments: Segment[] = fleet.os.map((family) => ({
    key: family.key,
    label: family.label,
    count: family.count,
    color: family.warning ? C.warning : (OS_COLORS[family.key] ?? C.primaryLight),
    note: family.warning ? "ควรเปลี่ยน" : undefined,
    active: activeOs === family.key,
    href: `${linkWith({ ...toTable, os: activeOs === family.key ? "" : family.key })}#devices`,
  }));

  const versionSegments: Segment[] = fleet.versions.map((version) => ({
    key: version.key || "unknown",
    label: version.key ? `Agent ${version.label}` : version.label,
    count: version.count,
    color: version.latest ? C.ok : version.outdated && version.key ? C.warning : version.key ? C.primaryLight : C.muted,
    note: version.latest ? "ล่าสุด" : undefined,
  }));

  const windowsTotal = fleet.activation.licensed + fleet.activation.notLicensed + fleet.activation.noData;
  const antivirusTotal = fleet.antivirus.ok + fleet.antivirus.disabled + fleet.antivirus.outdated + fleet.antivirus.missing + fleet.antivirus.noData;
  const topIssues = issueCounts.slice(0, 8);
  const maxIssue = Math.max(1, ...topIssues.map((item) => item.total));

  return (
    <div className="flex flex-col gap-4">
      {/* ── Overview: one sentence, one bar, three supporting numbers ── */}
      <section aria-labelledby="health-overview" className="rounded-2xl border border-[var(--line)] bg-white">
        <div className="grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <div className="flex flex-col justify-center p-5 sm:p-6">
            <h2 id="health-overview" className="text-sm font-semibold text-[var(--muted)]">ภาพรวมสุขภาพเครื่อง</h2>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className={`text-5xl font-semibold leading-none tracking-tight tabular-nums ${HEADLINE_COLOR[headline.tone]}`}>{n(headline.count)}</span>
              <span className="text-lg font-semibold text-[var(--foreground)]">{headline.text}</span>
              {headline.tone !== "success" && headline.tone !== "neutral" && (
                <span className="text-sm text-[var(--muted)]">จากทั้งหมด {n(total)} เครื่อง</span>
              )}
            </p>
            <div className="mt-5">
              <SegmentBar
                size="lg"
                segments={[
                  levelSegment("critical", "วิกฤต", mix.critical, C.critical),
                  levelSegment("warning", "ควรแก้ไข", mix.warning, C.warning),
                  levelSegment("info", "แจ้งให้ทราบ", mix.info, C.info),
                  levelSegment("ok", "ปกติ", mix.ok, C.ok),
                ]}
              />
            </div>
          </div>

          <dl className="grid divide-y divide-[var(--line)] border-t border-[var(--line)] sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:grid-cols-1 lg:divide-x-0 lg:divide-y lg:border-l lg:border-t-0">
            <Link
              href={`${linkWith({ ...toTable, conn: activeConnection === "online" ? "" : "online" })}#devices`}
              aria-current={activeConnection === "online" ? "true" : undefined}
              className={`group flex items-center justify-between gap-3 px-4 py-3 sm:flex-col sm:items-start sm:justify-center sm:gap-1 sm:py-4 transition-colors hover:bg-[var(--primary-soft)] sm:px-6 ${activeConnection === "online" ? "bg-[var(--primary-soft)]" : ""}`}
            >
              <dt className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: C.ok }} /> ออนไลน์
              </dt>
              <dd className="flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold tabular-nums text-[var(--foreground)]">{n(connection.online)}</span>
                <span className="text-xs tabular-nums text-[var(--muted)]">/ {n(total)} · {percentOf(connection.online, total)}%</span>
              </dd>
            </Link>
            <Link
              href={`${linkWith({ ...toTable, conn: activeConnection === "offline" ? "" : "offline" })}#devices`}
              aria-current={activeConnection === "offline" ? "true" : undefined}
              title={`ไม่ส่งข้อมูลเกิน ${thresholdLabel(offlineMinutes)}`}
              className={`flex items-center justify-between gap-3 px-4 py-3 sm:flex-col sm:items-start sm:justify-center sm:gap-1 sm:py-4 transition-colors hover:bg-[var(--primary-soft)] sm:px-6 ${activeConnection === "offline" ? "bg-[var(--primary-soft)]" : ""}`}
            >
              <dt className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: offlineTotal ? C.offline : C.never }} /> ออฟไลน์
              </dt>
              <dd className="flex items-baseline gap-1.5">
                <span className={`text-2xl font-semibold tabular-nums ${offlineTotal ? "text-[var(--state-danger-fg)]" : "text-[var(--foreground)]"}`}>{n(offlineTotal)}</span>
                <span className="truncate text-xs text-[var(--muted)]">เกิน {thresholdLabel(offlineMinutes)}</span>
              </dd>
            </Link>
            <Link
              href={`${linkWith({ ...toTable, issue: activeIssue === "agent-outdated" ? "" : "agent-outdated" })}#devices`}
              aria-current={activeIssue === "agent-outdated" ? "true" : undefined}
              className={`flex items-center justify-between gap-3 px-4 py-3 sm:flex-col sm:items-start sm:justify-center sm:gap-1 sm:py-4 transition-colors hover:bg-[var(--primary-soft)] sm:px-6 ${activeIssue === "agent-outdated" ? "bg-[var(--primary-soft)]" : ""}`}
            >
              <dt className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                <AppIcon name="refresh" size={13} /> Agent รุ่นเก่า
              </dt>
              <dd className="flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold tabular-nums text-[var(--foreground)]">{n(fleet.outdatedAgents)}</span>
                <span className="truncate text-xs text-[var(--muted)]">ล่าสุด {latestVersion}</span>
              </dd>
            </Link>
          </dl>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4 lg:self-start">
        {/* ── Fleet readiness: one stacked bar per metric ── */}
        <section aria-labelledby="fleet-readiness" className="rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 id="fleet-readiness" className="text-base font-semibold text-[var(--foreground)]">ความพร้อมของเครื่อง</h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">กดรายการเพื่อกรองตารางด้านล่าง</p>
            </div>
            {activeOs && <ClearLink href={linkWith({ os: "", page: "" })} />}
          </div>
          <div className="grid gap-6 sm:grid-cols-2 sm:gap-x-8">
            <SegmentBar title="ระบบปฏิบัติการ" caption={`${n(total)} เครื่อง`} segments={osSegments} />
            <SegmentBar title="รุ่น Agent" caption={`ล่าสุด ${latestVersion}`} segments={versionSegments} />
            {windowsTotal > 0 && (
              <SegmentBar
                title="การ Activate Windows"
                caption={`Windows ${n(windowsTotal)} เครื่อง`}
                segments={[
                  { key: "licensed", label: "Activate แล้ว", count: fleet.activation.licensed, color: C.ok },
                  { key: "not", label: "ไม่ได้ Activate", count: fleet.activation.notLicensed, color: C.critical, href: `${linkWith({ ...toTable, issue: activeIssue === "windows-not-activated" ? "" : "windows-not-activated" })}#devices`, active: activeIssue === "windows-not-activated" },
                  { key: "nodata", label: "ไม่มีข้อมูล", count: fleet.activation.noData, color: C.muted },
                ]}
              />
            )}
            {antivirusTotal > 0 && (
              <SegmentBar
                title="โปรแกรมป้องกันไวรัส"
                caption="Windows ที่ไม่ใช่ Server"
                segments={[
                  { key: "ok", label: "ทำงานปกติ", count: fleet.antivirus.ok, color: C.ok },
                  { key: "disabled", label: "ถูกปิด", count: fleet.antivirus.disabled, color: C.critical, href: `${linkWith({ ...toTable, issue: activeIssue === "antivirus" ? "" : "antivirus" })}#devices`, active: activeIssue === "antivirus" },
                  { key: "outdated", label: "ฐานข้อมูลเก่า", count: fleet.antivirus.outdated, color: C.warning, href: `${linkWith({ ...toTable, issue: activeIssue === "antivirus" ? "" : "antivirus" })}#devices`, active: activeIssue === "antivirus" },
                  { key: "missing", label: "ไม่พบโปรแกรม", count: fleet.antivirus.missing, color: C.never },
                  { key: "nodata", label: "ไม่มีข้อมูล", count: fleet.antivirus.noData, color: C.muted },
                ]}
              />
            )}
          </div>
        </section>

          {showFacilities && fleet.facilitiesByOffline.length > 0 && (
            <section aria-labelledby="facility-offline" className="rounded-2xl border border-[var(--line)] bg-white p-5">
              <h2 id="facility-offline" className="text-base font-semibold text-[var(--foreground)]">หน่วยงานที่มีเครื่องออฟไลน์</h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">มากที่สุด 10 อันดับ รวมเครื่องที่ยังไม่เคยรายงาน</p>
              <ol className="-mx-2 mt-3 grid gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2">
                {fleet.facilitiesByOffline.map((facility, index) => (
                  <li key={facility.facilityId}>
                    <Link
                      href={`${linkWith({ ...toTable, facility: String(facility.facilityId), conn: "offline" })}#devices`}
                      className="flex items-baseline justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-[var(--primary-soft)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
                    >
                      <span className="flex min-w-0 gap-2">
                        <span className="w-4 shrink-0 text-right text-xs tabular-nums text-[var(--muted)]">{n(index + 1)}</span>
                        <span className="truncate" title={facility.facilityName}>{facility.facilityName}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        <span className="font-semibold text-[var(--state-danger-fg)]">{n(facility.offline)}</span>
                        <span className="text-xs text-[var(--muted)]"> / {n(facility.total)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:self-start">
          {/* ── Most common problems, ranked ── */}
          <section aria-labelledby="top-issues" className="rounded-2xl border border-[var(--line)] bg-white p-5">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h2 id="top-issues" className="text-base font-semibold text-[var(--foreground)]">ปัญหาที่พบบ่อย</h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">จำนวนเครื่องที่พบ · กดเพื่อดูรายการ</p>
              </div>
              {activeIssue && <ClearLink href={linkWith({ issue: "", page: "" })} />}
            </div>
            {topIssues.length === 0 ? (
              <p className="flex items-center gap-2 py-4 text-sm text-[var(--state-success-fg)]">
                <AppIcon name="check" size={16} /> ไม่พบปัญหาในเครื่องที่ติดตั้ง Agent
              </p>
            ) : (
              <ol className="-mx-2 space-y-0.5">
                {topIssues.map((item) => {
                  const color = item.critical ? C.critical : item.warning ? C.warning : C.info;
                  const active = activeIssue === item.code;
                  return (
                    <li key={item.code}>
                      <Link
                        href={`${linkWith({ ...toTable, issue: active ? "" : item.code })}#devices`}
                        aria-current={active ? "true" : undefined}
                        className={`block rounded-lg px-2 py-1.5 transition-colors hover:bg-[var(--primary-soft)] focus-visible:outline-2 focus-visible:outline-[var(--primary)] ${active ? "bg-[var(--primary-soft)] ring-1 ring-[var(--primary-soft-strong)]" : ""}`}
                      >
                        <span className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="flex min-w-0 items-center gap-2">
                            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
                            <span className="truncate text-[var(--foreground)]" title={item.label}>{item.label}</span>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums text-[var(--foreground)]">{n(item.total)}</span>
                        </span>
                        <span aria-hidden="true" className="ml-4 mt-1 block h-1 overflow-hidden rounded-full bg-slate-100">
                          <span className="block h-full rounded-full" style={{ width: `${(item.total / maxIssue) * 100}%`, background: color }} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

        </div>
      </div>
    </div>
  );
}

