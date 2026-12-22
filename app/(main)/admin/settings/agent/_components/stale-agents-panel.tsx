"use client";

import { useState, useTransition } from "react";

import { retireStaleAgentsAction } from "@/app/(main)/admin/settings/agent/actions";
import { AppIcon } from "@/app/_components/ui/icon";
import { confirmAction } from "@/app/_components/ui/confirm";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { toast } from "@/app/_components/ui/toast";
import { formatThaiDateTime } from "@/lib/date-format";

export type StaleAgentRow = {
  id: number;
  hostname: string | null;
  facilityName: string;
  agentVersion: string | null;
  lastContactAt: string;
  daysSilent: number;
  selfUninstall: boolean;
};

const COLUMNS: DataTableColumn[] = [
  { id: "select", header: <span className="sr-only">เลือก</span>, label: "เลือก", sortable: false, className: "w-10" },
  { id: "host", header: "เครื่อง" },
  { id: "facility", header: "หน่วยงาน", className: "text-xs" },
  { id: "days", header: "เงียบมา", align: "right", firstDesc: true, className: "font-medium text-[var(--state-warning-fg)]" },
  { id: "contact", header: "ติดต่อล่าสุด", firstDesc: true, className: "whitespace-nowrap text-xs tabular-nums text-[var(--muted)]" },
];

/** N6: เครื่องที่ไม่ส่งข้อมูลเกินเกณฑ์ — เลือกแล้วยืนยันเลิกใช้ทีเดียว */
export function StaleAgentsPanel({ rows, days }: { rows: StaleAgentRow[]; days: number }) {
  const [selected, setSelected] = useState<Set<number>>(() => new Set(rows.map((row) => row.id)));
  const [pending, startTransition] = useTransition();
  if (rows.length === 0) return null;

  const allChecked = selected.size === rows.length;
  const toggle = (id: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const tableRows: DataTableRow[] = rows.map((row) => {
    const hostname = row.hostname ?? `Device #${row.id}`;
    const checkbox = <input type="checkbox" aria-label={`เลือก ${row.hostname ?? row.id}`} checked={selected.has(row.id)} onChange={() => toggle(row.id)} />;
    const days = `${row.daysSilent.toLocaleString("th-TH")} วัน`;
    const agent = (
      <span className="block text-xs text-[var(--muted)]">
        Agent {row.agentVersion ?? "-"}
        {!row.selfUninstall && " · ถ้ากลับมาต้องถอนด้วยมือ"}
      </span>
    );
    return {
      id: row.id,
      search: `${hostname} ${row.facilityName}`,
      filter: { facility: row.facilityName },
      sort: { host: hostname, facility: row.facilityName, days: row.daysSilent, contact: row.lastContactAt },
      csv: [hostname, row.agentVersion ?? "", row.facilityName, row.daysSilent, formatThaiDateTime(row.lastContactAt), row.selfUninstall ? "ได้" : "ไม่ได้ (ต้องถอนด้วยมือ)"],
      cells: {
        select: checkbox,
        host: (
          <>
            <span className="block font-medium">{hostname}</span>
            {agent}
          </>
        ),
        facility: row.facilityName,
        days,
        contact: formatThaiDateTime(row.lastContactAt),
      },
      card: (
        <label className="flex items-start gap-3">
          <span className="pt-1">{checkbox}</span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate font-medium">{hostname}</span>
              <span className="shrink-0 text-sm font-medium tabular-nums text-[var(--state-warning-fg)]">{days}</span>
            </span>
            <span className="block text-xs text-[var(--muted)]">{row.facilityName} · ติดต่อล่าสุด {formatThaiDateTime(row.lastContactAt)}</span>
            {agent}
          </span>
        </label>
      ),
    };
  });

  async function retire() {
    const ids = [...selected];
    const ok = await confirmAction({
      title: `ยืนยันเลิกใช้ ${ids.length} เครื่อง?`,
      text: "ระบบจะยกเลิกกุญแจของเครื่อง เลิกนับในสถานะออนไลน์/ออฟไลน์ และหยุดแจ้งเตือน · ประวัติและทะเบียนครุภัณฑ์ยังอยู่ · ถ้าเครื่องกลับมา Agent 2.2 ขึ้นไปจะถอนตัวเอง",
      confirmText: "ยืนยันเลิกใช้",
      danger: true,
    });
    if (!ok) return;
    startTransition(async () => {
      const result = await retireStaleAgentsAction(ids);
      if (result.ok) toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <section aria-labelledby="stale-agents-heading" className="glass-panel overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-3">
        <div>
          <h2 id="stale-agents-heading" className="flex items-center gap-2 text-base font-semibold">
            <AppIcon name="power-off" size={18} className="text-[var(--state-warning-fg)]" /> เครื่องที่ไม่ส่งข้อมูลเกิน {days.toLocaleString("th-TH")} วัน ({rows.length.toLocaleString("th-TH")})
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">เครื่องเหล่านี้อาจจำหน่าย ย้าย หรือลงระบบใหม่ไปแล้ว — ถ้าเลิกใช้จริง ให้ยืนยันเพื่อหยุดนับและหยุดแจ้งเตือน</p>
        </div>
        <button type="button" onClick={retire} disabled={pending || selected.size === 0} aria-busy={pending} className="danger-action action-sm gap-1.5">
          <AppIcon name="power-off" size={14} /> {pending ? "กำลังดำเนินการ…" : `ยืนยันเลิกใช้ที่เลือก (${selected.size.toLocaleString("th-TH")})`}
        </button>
      </div>
      <DataTable
        caption="เครื่องที่ไม่ส่งข้อมูลเกินเกณฑ์"
        columns={COLUMNS}
        rows={tableRows}
        bare
        searchPlaceholder="ค้นหาชื่อเครื่อง หรือหน่วยงาน"
        filters={[{ id: "facility", label: "หน่วยงาน", searchable: true }]}
        initialSort={{ key: "days", dir: "desc" }}
        pageSize={100}
        csvName="เครื่องที่ไม่ส่งข้อมูล-Agent"
        csvHeaders={["ชื่อเครื่อง", "รุ่น Agent", "หน่วยงาน", "เงียบมา (วัน)", "ติดต่อล่าสุด", "ถอนตัวเองได้"]}
        toolbar={
          <label className="inline-flex min-h-10 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={allChecked}
              onChange={() => setSelected(allChecked ? new Set() : new Set(rows.map((row) => row.id)))}
            />
            เลือกทั้งหมด
          </label>
        }
      />
    </section>
  );
}
