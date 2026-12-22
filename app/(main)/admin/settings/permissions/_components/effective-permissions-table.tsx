"use client";

import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { StatusBadge, activeTone } from "@/app/_components/ui/status-badge";
import { roleLabel } from "@/lib/app-brand";
import type { AppRole } from "@/lib/permission-definitions";

export type EffectivePermissionUser = {
  id: number;
  fullName: string;
  role: AppRole;
  isActive: boolean;
  granted: string[];
};

const ROLE_RANK: Record<AppRole, number> = { admin: 0, officer: 1, viewer: 2 };

const COLUMNS: DataTableColumn[] = [
  { id: "name", header: "ผู้ใช้", className: "font-medium" },
  { id: "role", header: "บทบาท" },
  { id: "status", header: "สถานะ" },
  { id: "allowed", header: "อนุญาต", firstDesc: true },
  { id: "keys", header: "สิทธิ์สำคัญ", sortable: false },
];

/** สิทธิ์ที่มีผลจริงรายผู้ใช้ — ใช้ DataTable มาตรฐาน (ค้นหา ตัวกรอง เรียง แบ่งหน้า CSV) */
export function EffectivePermissionsTable({ users, total }: { users: EffectivePermissionUser[]; total: number }) {
  const rows: DataTableRow[] = users.map((account) => {
    const role = roleLabel(account.role);
    const status = account.isActive ? "ใช้งานอยู่" : "ปิดใช้งาน";
    const roleBadge = <StatusBadge tone="info">{roleLabel(account.role)}</StatusBadge>;
    const statusBadge = <StatusBadge tone={activeTone(account.isActive)}>{status}</StatusBadge>;
    const keys = (
      <div className="flex flex-wrap gap-1.5">
        {account.granted.slice(0, 4).map((key) => (
          <code key={key} className="rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] text-[var(--primary-text)]">
            {key}
          </code>
        ))}
        {account.granted.length > 4 && (
          <span className="rounded-md bg-[var(--state-neutral-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--state-neutral-fg)]">
            +{account.granted.length - 4}
          </span>
        )}
      </div>
    );
    const allowed = `${account.granted.length} / ${total}`;
    return {
      id: account.id,
      search: `${account.fullName} ${role} ${status} ${account.granted.join(" ")}`,
      filter: { role, status },
      sort: { name: account.fullName, role: ROLE_RANK[account.role], status: account.isActive ? 0 : 1, allowed: account.granted.length },
      csv: [account.fullName, role, status, allowed, account.granted.join(", ")],
      cells: {
        name: account.fullName,
        role: roleBadge,
        status: statusBadge,
        allowed: <span className="font-semibold tabular-nums text-[var(--foreground)]">{allowed}</span>,
        keys,
      },
      card: (
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 font-semibold leading-snug">{account.fullName}</p>
            <span className="shrink-0 text-sm font-semibold tabular-nums">{allowed}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">{roleBadge}{statusBadge}</div>
          {keys}
        </div>
      ),
    };
  });

  return (
    <div className="glass-panel overflow-hidden rounded-2xl">
      <div className="border-b border-black/6 px-5 py-4">
        <h2 className="text-lg font-semibold">สิทธิ์ที่มีผลจริงรายผู้ใช้</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          แสดงสิทธิ์ตามบทบาทปัจจุบันของผู้ใช้แต่ละบัญชี เพื่อช่วยตรวจสอบผลกระทบก่อนเปลี่ยนนโยบาย
        </p>
      </div>
      <DataTable
        caption="สิทธิ์ที่มีผลจริงรายผู้ใช้"
        columns={COLUMNS}
        rows={rows}
        numbered
        searchPlaceholder="ค้นหาชื่อผู้ใช้ บทบาท หรือรหัสสิทธิ์"
        filters={[
          { id: "role", label: "บทบาท" },
          { id: "status", label: "สถานะ" },
        ]}
        csvName="สิทธิ์รายผู้ใช้-ATACS"
        csvHeaders={["ผู้ใช้", "บทบาท", "สถานะ", "อนุญาต", "สิทธิ์ที่ได้รับ"]}
        emptyText="ไม่พบผู้ใช้ตามเงื่อนไข"
        bare
      />
    </div>
  );
}
