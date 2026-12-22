import Link from "next/link";

import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { AppIcon } from "@/app/_components/ui/icon";
import { formatThaiDateTime } from "@/lib/date-format";
import type { UnknownAgentSummary } from "@/lib/agent-auth-failure";
import type { IpGeoRow } from "@/lib/visitor-log-data";
import { locationLabel } from "@/lib/visitor-log";

const COLUMNS: DataTableColumn[] = [
  { id: "machine", header: "เครื่อง (จากข้อมูลที่ Agent ส่งมา)" },
  { id: "reports", header: "ส่งมา", align: "right", firstDesc: true },
  { id: "ip", header: "IP ล่าสุด", sortable: false, className: "text-xs" },
  { id: "period", header: "ช่วงเวลา", firstDesc: true, className: "whitespace-nowrap text-xs tabular-nums text-[var(--muted)]" },
];

/**
 * Agents still reporting with an id that is no longer in the database (SEC8). Their key cannot be checked, so
 * they cannot be told to uninstall: someone has to remove them on the machine itself.
 */
export function UnknownAgentsPanel({ agents, geo }: { agents: UnknownAgentSummary[]; geo: Map<string, IpGeoRow> }) {
  if (agents.length === 0) return null;
  // IP แสดงในตารางเท่าเดิม แต่ไม่อยู่ในคำค้นหา ตัวกรอง หรือไฟล์ CSV
  const rows: DataTableRow[] = agents.map((agent) => {
    const machine = agent.machine?.replace(/^[^·]*ไม่มีในระบบ[^·]*·\s*/, "") ?? "ไม่ทราบข้อมูลเครื่อง (Agent ส่ง heartbeat อย่างเดียว)";
    const location = locationLabel(geo.get(agent.ips[0]) ?? null);
    const ip = (
      <>
        <span className="font-mono">{agent.ips[0]}</span>
        <span className="block text-[var(--muted)]">{location}</span>
        {agent.ips.length > 1 && <span className="block text-[var(--muted)]">และอีก {(agent.ips.length - 1).toLocaleString("th-TH")} IP</span>}
      </>
    );
    const period = (
      <>
        {formatThaiDateTime(agent.firstSeen)}
        <span className="block">ถึง {formatThaiDateTime(agent.lastSeen)}</span>
      </>
    );
    return {
      id: agent.agentId,
      className: "align-top",
      search: `${machine} ${agent.agentId}`,
      sort: { machine, reports: agent.reports, period: agent.lastSeen },
      csv: [machine, agent.agentId, agent.reports, formatThaiDateTime(agent.firstSeen), formatThaiDateTime(agent.lastSeen)],
      cells: {
        machine: (
          <>
            <p className="font-medium">{machine}</p>
            <p className="font-mono text-[11px] text-[var(--muted)]">{agent.agentId}</p>
          </>
        ),
        reports: `${agent.reports.toLocaleString("th-TH")} ครั้ง`,
        ip,
        period,
      },
      card: (
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <p className="min-w-0 font-medium">{machine}</p>
            <span className="shrink-0 text-sm tabular-nums">{agent.reports.toLocaleString("th-TH")} ครั้ง</span>
          </div>
          <p className="break-all font-mono text-[11px] text-[var(--muted)]">{agent.agentId}</p>
          <div className="mt-1.5 text-xs">{ip}</div>
          <p className="mt-1 text-xs tabular-nums text-[var(--muted)]">{period}</p>
        </div>
      ),
    };
  });
  return (
    <section aria-labelledby="unknown-agents-heading" className="glass-panel overflow-hidden rounded-2xl border-[var(--state-warning-border)]">
      <div className="border-b border-[var(--line)] px-5 py-3">
        <h2 id="unknown-agents-heading" className="flex items-center gap-2 text-base font-semibold">
          <AppIcon name="warning" size={18} className="text-[var(--state-warning-fg)]" /> Agent ที่ไม่มีในระบบ ({agents.length.toLocaleString("th-TH")})
        </h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          เครื่องเหล่านี้ยังติดตั้ง Agent อยู่ แต่ข้อมูลเครื่องถูกลบออกจากฐานข้อมูลแล้ว ระบบจึงสั่งถอนจากระยะไกลไม่ได้ —
          ให้ถอนที่ตัวเครื่องด้วยคำสั่งถอนการติดตั้งด้านล่าง หรือติดตั้งใหม่ถ้าต้องการใช้งานต่อ (90 วันล่าสุด)
        </p>
      </div>
      <DataTable
          verticalAlign="top"
        caption="Agent ที่ไม่มีในระบบ"
        columns={COLUMNS}
        rows={rows}
        bare
        searchPlaceholder="ค้นหาชื่อเครื่อง หรือรหัส Agent"
        initialSort={{ key: "period", dir: "desc" }}
        pageSize={10}
        csvName="Agent-ที่ไม่มีในระบบ"
        csvHeaders={["เครื่อง (จากข้อมูลที่ Agent ส่งมา)", "รหัส Agent", "ส่งมา (ครั้ง)", "พบครั้งแรก", "พบล่าสุด"]}
      />
      <p className="border-t border-[var(--line)] px-5 py-2.5 text-xs text-[var(--muted)]">
        ประวัติทั้งหมด: <Link href="/admin/security/?type=agent_unknown_id&days=90" className="font-medium text-[var(--primary-text)] hover:underline">ความปลอดภัยระบบ › บันทึกเหตุการณ์</Link>
      </p>
    </section>
  );
}
