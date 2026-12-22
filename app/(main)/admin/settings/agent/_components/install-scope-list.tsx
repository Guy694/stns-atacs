"use client";

import { useTransition } from "react";

import { ActionIconButton } from "@/app/_components/ui/action-icon-button";
import { AppIcon } from "@/app/_components/ui/icon";
import { confirmAction } from "@/app/_components/ui/confirm";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { toast } from "@/app/_components/ui/toast";
import { revokeAgentEnrollmentAction, revokeInstallCommand } from "@/app/(main)/admin/settings/agent/actions";
import { formatThaiDateTime } from "@/lib/date-format";

import { formatRelativeThai } from "./relative-time";

export type InstallScopeRow = {
  key: string;
  facilityId: number;
  facilityName: string;
  workGroupId: number | null;
  workGroupName: string | null;
  deviceCount: number;
  lastUsedAt: string | null;
  createdAt: string;
};

export type LegacyEnrollmentRow = {
  id: number;
  facilityName: string;
  enrollmentName: string;
  workGroupName: string | null;
  expiresAt: string | null;
  lastUsedAt: string | null;
};

const th = "px-4 py-2.5 font-medium whitespace-nowrap";

const SCOPE_COLUMNS: DataTableColumn[] = [
  { id: "facility", header: "หน่วยงาน / กลุ่มงาน" },
  { id: "devices", header: "เครื่องที่ลงทะเบียน", align: "right", firstDesc: true },
  { id: "lastUsed", header: "ใช้ล่าสุด", firstDesc: true, className: "whitespace-nowrap text-[var(--muted)]" },
  { id: "created", header: "เปิดเมื่อ", firstDesc: true, className: "whitespace-nowrap text-[var(--muted)]" },
  { id: "action", header: <span className="sr-only">การจัดการ</span>, label: "การจัดการ", align: "right", sortable: false, className: "w-16" },
];

export function InstallScopeList({ scopes, legacy, nowMs }: { scopes: InstallScopeRow[]; legacy: LegacyEnrollmentRow[]; nowMs: number }) {
  const [pending, startTransition] = useTransition();

  async function revokeScope(row: InstallScopeRow) {
    const label = row.workGroupName ? `${row.facilityName} · ${row.workGroupName}` : row.facilityName;
    const ok = await confirmAction({
      title: `ยกเลิกรหัสติดตั้งของ ${label} ?`,
      text: "คำสั่งติดตั้งที่คัดลอกไปแล้วจะลงทะเบียนเครื่องใหม่ไม่ได้อีก เครื่องที่ติดตั้งแล้วยังรายงานได้ตามปกติ เมื่อคัดลอกคำสั่งครั้งถัดไประบบจะออกรหัสใหม่ให้เอง",
      confirmText: "ยกเลิกรหัสติดตั้ง",
      danger: true,
    });
    if (!ok) return;
    startTransition(async () => {
      try {
        const result = await revokeInstallCommand({ facilityId: row.facilityId, workGroupId: row.workGroupId });
        if (result.ok) toast.success(result.message);
        else toast.error(result.message);
      } catch {
        toast.error("ยกเลิกรหัสติดตั้งไม่สำเร็จ กรุณาลองใหม่");
      }
    });
  }

  async function revokeLegacy(row: LegacyEnrollmentRow) {
    const ok = await confirmAction({
      title: `ปิดรหัสแบบเดิม “${row.enrollmentName}” ?`,
      text: "เครื่องที่ยังไม่ได้ลงทะเบียนจะใช้รหัสนี้ไม่ได้อีก เครื่องที่ติดตั้งแล้วยังทำงานตามปกติ",
      confirmText: "ปิดรหัส",
      danger: true,
    });
    if (!ok) return;
    const formData = new FormData();
    formData.set("enrollmentId", String(row.id));
    startTransition(async () => {
      try {
        await revokeAgentEnrollmentAction(formData);
        toast.success("ปิดรหัสแบบเดิมแล้ว");
      } catch {
        toast.error("ปิดรหัสไม่สำเร็จ กรุณาลองใหม่");
      }
    });
  }

  const scopeRows: DataTableRow[] = scopes.map((row) => {
    const lastUsed = row.lastUsedAt ? formatRelativeThai(row.lastUsedAt, nowMs) : "ยังไม่ถูกใช้";
    const created = formatThaiDateTime(row.createdAt);
    const revoke = <ActionIconButton icon="power-off" tone="danger" label="ยกเลิกรหัสติดตั้ง" disabled={pending} onClick={() => revokeScope(row)} />;
    return {
      id: row.key,
      search: `${row.facilityName} ${row.workGroupName ?? ""}`,
      filter: { facility: row.facilityName, used: row.lastUsedAt ? "เคยใช้แล้ว" : "ยังไม่ถูกใช้" },
      sort: { facility: row.facilityName, devices: row.deviceCount, lastUsed: row.lastUsedAt, created: row.createdAt },
      csv: [row.facilityName, row.workGroupName ?? "", row.deviceCount, row.lastUsedAt ? formatThaiDateTime(row.lastUsedAt) : "ยังไม่ถูกใช้", created],
      cells: {
        facility: (
          <>
            <p className="font-medium">{row.facilityName}</p>
            {row.workGroupName ? <p className="text-xs text-[var(--muted)]">{row.workGroupName}</p> : null}
          </>
        ),
        devices: row.deviceCount.toLocaleString("th-TH"),
        lastUsed: <span title={row.lastUsedAt ? formatThaiDateTime(row.lastUsedAt) : undefined}>{lastUsed}</span>,
        created,
        action: revoke,
      },
      card: (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium">{row.facilityName}</p>
            {row.workGroupName ? <p className="text-xs text-[var(--muted)]">{row.workGroupName}</p> : null}
            <p className="mt-1 text-xs text-[var(--muted)]">
              {row.deviceCount.toLocaleString("th-TH")} เครื่อง · ใช้ล่าสุด {lastUsed} · เปิดเมื่อ {created}
            </p>
          </div>
          {revoke}
        </div>
      ),
    };
  });

  return (
    <div className="min-w-0">
      {scopes.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-[var(--muted)]">
          ยังไม่มีหน่วยงานที่เปิดให้ติดตั้ง — เมื่อคัดลอกคำสั่งติดตั้งครั้งแรก หน่วยงานนั้นจะแสดงที่นี่
        </p>
      ) : (
        <DataTable
          caption="หน่วยงานที่เปิดให้ติดตั้ง Agent"
          columns={SCOPE_COLUMNS}
          rows={scopeRows}
          bare
          searchPlaceholder="ค้นหาหน่วยงาน หรือกลุ่มงาน"
          filters={[
            { id: "facility", label: "หน่วยงาน", searchable: true },
            { id: "used", label: "การใช้งานรหัส" },
          ]}
          initialSort={{ key: "facility", dir: "asc" }}
          pageSize={10}
          csvName="หน่วยงานที่เปิดให้ติดตั้ง-Agent"
          csvHeaders={["หน่วยงาน", "กลุ่มงาน", "เครื่องที่ลงทะเบียน", "ใช้ล่าสุด", "เปิดเมื่อ"]}
          emptyText="ไม่พบหน่วยงานที่ตรงกับตัวกรอง"
        />
      )}

      {legacy.length > 0 ? (
        <details className="group border-t border-[var(--line)]">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium text-[var(--accent-strong)] hover:bg-[var(--primary-soft)]/50">
            <AppIcon name="chevron-right" size={16} aria-hidden="true" className="transition group-open:rotate-90" />
            รหัสแบบเดิม ({legacy.length.toLocaleString("th-TH")} รายการที่ยังเปิดอยู่)
          </summary>
          <div className="overflow-x-auto pb-2">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-y border-[var(--line)] text-xs text-[var(--muted)]">
                  <th className={`${th} text-left`}>หน่วยงาน</th>
                  <th className={`${th} text-left`}>ชื่อกำกับ</th>
                  <th className={`${th} text-left`}>หมดอายุ</th>
                  <th className={`${th} text-left`}>ใช้ล่าสุด</th>
                  <th className={`${th} w-16 text-right`}><span className="sr-only">การจัดการ</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {legacy.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-2 font-medium">{row.facilityName}</td>
                    <td className="px-4 py-2 text-[var(--muted)]">{row.enrollmentName}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-[var(--muted)]">{row.expiresAt ? formatThaiDateTime(row.expiresAt) : "ไม่หมดอายุ"}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-[var(--muted)]">{row.lastUsedAt ? formatRelativeThai(row.lastUsedAt, nowMs) : "-"}</td>
                    <td className="px-4 py-1.5 text-right">
                      <ActionIconButton icon="power-off" tone="danger" label="ปิดรหัสแบบเดิม" disabled={pending} onClick={() => revokeLegacy(row)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </div>
  );
}
