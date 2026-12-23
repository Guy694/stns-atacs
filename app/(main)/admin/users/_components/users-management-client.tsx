"use client";

import { useCallback, useMemo, useState, useTransition } from "react";

import { ActionIconButton } from "@/app/_components/ui/action-icon-button";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { AppIcon } from "@/app/_components/ui/icon";
import { EmptyState } from "@/app/(main)/admin/_components/page-hero";
import { EmptyHint } from "@/app/_components/ui/empty-hint";
import { StatusBadge, activeTone } from "@/app/_components/ui/status-badge";
import { approveUsersAction } from "@/app/(main)/admin/users/actions";
import { UserRowActions } from "@/app/(main)/admin/users/_components/user-row-actions";
import { formatThaiDateTime } from "@/lib/date-format";

export type ManagedUser = {
  id: number;
  thaid_cid: string | null;
  full_name: string;
  officer_position: string | null;
  email: string | null;
  username: string | null;
  role: "admin" | "officer" | "viewer";
  facility_id: number | null;
  is_active: number;
  last_login_at: Date | string | null;
  /** SEC-04: 1 = ผู้ดูแลระบบอนุญาตให้ผูก ThaiD ครั้งแรกด้วยชื่อ-นามสกุล */
  thaid_link_enabled?: number | null;
};

type FacilityOption = {
  id: number;
  facility_name: string;
  district_name: string | null;
  typecode?: string | null;
};

type Props = {
  users: ManagedUser[];
  facilities: FacilityOption[];
  currentUserId: number;
  /** SEC-04: false เมื่อยังไม่ได้รัน database/add_thaid_link_approval.sql */
  thaidLinkColumnAvailable?: boolean;
};

function formatDate(value: Date | string | null) {
  if (!value) return "ยังไม่เคยเข้าใช้งาน";
  return formatThaiDateTime(value);
}

function roleLabel(role: ManagedUser["role"]) {
  if (role === "admin") return "ผู้ดูแลระบบ";
  if (role === "viewer") return "ผู้ดูข้อมูล";
  return "เจ้าหน้าที่";
}

const roleRank: Record<ManagedUser["role"], number> = { admin: 0, officer: 1, viewer: 2 };

function isoOrNull(value: Date | string | null) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function UserActions({ user, facilities, currentUserId, thaidLinkColumnAvailable }: { user: ManagedUser; facilities: FacilityOption[]; currentUserId: number; thaidLinkColumnAvailable: boolean }) {
  return (
    <UserRowActions
      userId={user.id}
      fullName={user.full_name}
      officerPosition={user.officer_position}
      email={user.email}
      username={user.username}
      thaidCid={user.thaid_cid}
      currentFacilityId={user.facility_id}
      facilities={facilities}
      currentActive={!!user.is_active}
      currentRole={user.role}
      hasUsername={!!user.username}
      isSelf={user.id === currentUserId}
      thaidLinkEnabled={Number(user.thaid_link_enabled ?? 0) === 1}
      thaidLinkColumnAvailable={thaidLinkColumnAvailable}
    />
  );
}

const PENDING_COLUMNS: DataTableColumn[] = [
  { id: "select", header: "", sortable: false, className: "w-12" },
  { id: "name", header: "ผู้ลงทะเบียน" },
  { id: "contact", header: "ข้อมูลติดต่อ" },
  { id: "facility", header: "หน่วยงาน" },
  { id: "action", header: "ดำเนินการ", align: "right", sortable: false },
];

const USER_COLUMNS: DataTableColumn[] = [
  { id: "name", header: "ผู้ใช้งาน" },
  { id: "account", header: "บัญชี" },
  { id: "facility", header: "หน่วยงาน" },
  { id: "role", header: "สิทธิ์" },
  { id: "status", header: "สถานะ" },
  { id: "lastLogin", header: "เข้าใช้งานล่าสุด", firstDesc: true },
  { id: "action", header: "จัดการ", align: "right", sortable: false },
];

export function UsersManagementClient({ users, facilities, currentUserId, thaidLinkColumnAvailable = false }: Props) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [successMessage, setSuccessMessage] = useState("");
  const [approvePending, startApprove] = useTransition();

  const pendingRegistrations = useMemo(() => users.filter((user) => !user.is_active && !user.last_login_at), [users]);
  const systemUsers = useMemo(() => users.filter((user) => user.is_active || user.last_login_at), [users]);
  const facilityNameById = useMemo(
    () =>
      new Map(
        facilities.map((facility) => [
          facility.id,
          `${facility.facility_name}${facility.district_name ? ` · อ.${facility.district_name}` : ""}`,
        ])
      ),
    [facilities]
  );

  const allPendingSelected =
    pendingRegistrations.length > 0 && pendingRegistrations.every((user) => selectedIds.includes(user.id));

  const toggleSelected = useCallback((userId: number) => {
    setSelectedIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId]
    );
  }, []);

  const approveSelected = useCallback((ids: number[]) => {
    if (ids.length === 0) return;
    const confirmed = window.confirm(`ยืนยันอนุมัติผู้ลงทะเบียน ${ids.length} รายการให้เข้าใช้งานระบบ?`);
    if (!confirmed) return;
    startApprove(async () => {
      await approveUsersAction(ids);
      setSelectedIds([]);
      setSuccessMessage(`อนุมัติผู้ลงทะเบียน ${ids.length} รายการเรียบร้อยแล้ว`);
    });
  }, []);

  const pendingRows = useMemo<DataTableRow[]>(() => {
    const facilityLabel = (user: ManagedUser) =>
      user.facility_id ? facilityNameById.get(user.facility_id) ?? `หน่วยงาน #${user.facility_id}` : null;

    return pendingRegistrations.map((user) => {
      const facility = facilityLabel(user);
      const position = user.officer_position ?? "ยังไม่ระบุตำแหน่ง";
      const checkbox = (size: string) => (
        <input
          type="checkbox"
          checked={selectedIds.includes(user.id)}
          onChange={() => toggleSelected(user.id)}
          aria-label={`เลือก ${user.full_name}`}
          className={`${size} accent-[var(--accent-strong)]`}
        />
      );
      return {
        id: user.id,
        search: [user.full_name, user.officer_position, user.email, user.username, facility].filter(Boolean).join(" "),
        filter: { facility: facility ?? "ยังไม่ระบุ" },
        sort: { name: user.full_name, contact: user.email ?? user.username, facility },
        csv: [user.full_name, position, user.username ?? "", facility ?? "ยังไม่ระบุ"],
        cells: {
          select: checkbox("h-4 w-4"),
          name: (
            <>
              <p className="font-semibold">{user.full_name}</p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{position}</p>
            </>
          ),
          contact: (
            <div className="text-[var(--muted)]">
              <p>{user.email ?? "ไม่มีอีเมล"}</p>
              <p className="mt-0.5 font-mono text-xs">{user.username ? `@${user.username}` : "ยืนยันตัวตนภายนอก"}</p>
            </div>
          ),
          facility: <span className="text-[var(--muted)]">{facility ?? "ยังไม่ระบุ"}</span>,
          action: (
            <ActionIconButton
              icon="check"
              tone="primary"
              label={`อนุมัติ ${user.full_name}`}
              disabled={approvePending}
              onClick={() => approveSelected([user.id])}
            />
          ),
        },
        card: (
          <article className="space-y-3">
            <div className="flex items-start gap-3">
              <span className="mt-1 flex">{checkbox("h-5 w-5")}</span>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold">{user.full_name}</h3>
                <p className="text-sm text-[var(--muted)]">{position}</p>
              </div>
            </div>
            <dl className="grid gap-2 text-sm">
              <div><dt className="text-xs text-[var(--muted)]">อีเมล</dt><dd className="break-all">{user.email ?? "ไม่มีอีเมล"}</dd></div>
              <div><dt className="text-xs text-[var(--muted)]">หน่วยงาน</dt><dd>{facility ?? "ยังไม่ระบุ"}</dd></div>
            </dl>
            <button
              type="button"
              disabled={approvePending}
              onClick={() => approveSelected([user.id])}
              className="primary-action w-full"
            >
              <AppIcon name="check" size={16} />
              อนุมัติผู้ลงทะเบียนรายนี้
            </button>
          </article>
        ),
      };
    });
  }, [pendingRegistrations, selectedIds, approvePending, facilityNameById, toggleSelected, approveSelected]);

  const userRows = useMemo<DataTableRow[]>(
    () =>
      systemUsers.map((user) => {
        const facility = user.facility_id ? facilityNameById.get(user.facility_id) ?? `หน่วยงาน #${user.facility_id}` : null;
        const shownFacility = user.role === "officer" ? facility : null;
        const statusLabel = user.is_active ? "ใช้งานอยู่" : "ปิดใช้งาน";
        const roleBadge = <StatusBadge tone="info">{roleLabel(user.role)}</StatusBadge>;
        const statusBadge = <StatusBadge tone={activeTone(!!user.is_active)}>{statusLabel}</StatusBadge>;
        const actions = <UserActions user={user} facilities={facilities} currentUserId={currentUserId} thaidLinkColumnAvailable={thaidLinkColumnAvailable} />;
        return {
          id: user.id,
          // ค้นหาด้วย ThaiD ได้เหมือนเดิม (ไม่แสดงในตารางและไม่ส่งออก CSV)
          search: [user.full_name, user.officer_position, user.email, user.username, user.thaid_cid, shownFacility].filter(Boolean).join(" "),
          filter: { facility: facility ?? "ยังไม่ระบุ", role: roleLabel(user.role), status: statusLabel },
          sort: {
            name: user.full_name,
            account: user.email ?? user.username,
            facility: shownFacility,
            role: roleRank[user.role],
            status: user.is_active ? 0 : 1,
            lastLogin: isoOrNull(user.last_login_at),
          },
          csv: [user.full_name, user.officer_position ?? "", user.username ?? "", shownFacility ?? "", roleLabel(user.role), statusLabel, formatDate(user.last_login_at)],
          cells: {
            name: (
              <>
                <p className="font-semibold">{user.full_name}</p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">{user.officer_position ?? "–"}</p>
              </>
            ),
            account: (
              <div className="text-[var(--muted)]">
                <p className="break-all">{user.email ?? "ไม่มีอีเมล"}</p>
                <p className="mt-0.5 font-mono text-xs">{user.username ? `@${user.username}` : "ThaiD / Google"}</p>
              </div>
            ),
            facility: <span className="text-[var(--muted)]">{shownFacility || "–"}</span>,
            role: roleBadge,
            status: statusBadge,
            lastLogin: <span className="text-xs text-[var(--muted)]">{formatDate(user.last_login_at)}</span>,
            action: actions,
          },
          card: (
            <article className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold">{user.full_name}</h3>
                  <p className="text-sm text-[var(--muted)]">{user.officer_position ?? roleLabel(user.role)}</p>
                </div>
                {actions}
              </div>
              <div className="flex flex-wrap gap-2">
                {roleBadge}
                {statusBadge}
              </div>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-[var(--muted)]">บัญชี</dt><dd className="break-all">{user.email ?? user.username ?? "ThaiD / Google"}</dd></div>
                <div><dt className="text-xs text-[var(--muted)]">เข้าใช้งานล่าสุด</dt><dd>{formatDate(user.last_login_at)}</dd></div>
              </dl>
            </article>
          ),
        };
      }),
    [systemUsers, facilityNameById, facilities, currentUserId, thaidLinkColumnAvailable]
  );

  const pendingColumns = PENDING_COLUMNS.map((column) =>
    column.id === "select"
      ? {
          ...column,
          label: "เลือก",
          header: (
            <input
              type="checkbox"
              checked={allPendingSelected}
              onChange={() => setSelectedIds(allPendingSelected ? [] : pendingRegistrations.map((user) => user.id))}
              aria-label="เลือกผู้ลงทะเบียนทั้งหมด"
              className="h-4 w-4 accent-[var(--accent-strong)]"
            />
          ),
        }
      : column
  );

  return (
    <div className="space-y-10">
      <p aria-live="polite" className="sr-only">{successMessage}</p>
      <section aria-labelledby="pending-users-heading" data-staff-tour="users-pending" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="pending-users-heading" className="text-xl font-semibold">ผู้ลงทะเบียนรออนุมัติ</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">ตรวจสอบข้อมูลและเลือกอนุมัติรายคนหรือหลายรายการพร้อมกัน</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--state-warning-bg)] px-3 py-1 text-sm font-semibold text-[var(--state-warning-fg)]">
              {pendingRegistrations.length} รายการ
            </span>
            {selectedIds.length > 0 && (
              <button
                type="button"
                disabled={approvePending}
                onClick={() => approveSelected(selectedIds)}
                className="primary-action action-sm"
              >
                <AppIcon name="check" size={16} />
                {approvePending ? "กำลังอนุมัติ..." : `อนุมัติที่เลือก (${selectedIds.length})`}
              </button>
            )}
          </div>
        </div>

        {pendingRegistrations.length === 0 ? (
          <EmptyState
            icon="check"
            tone="success"
            title="ไม่มีผู้ลงทะเบียนที่รออนุมัติ"
            description="รายการใหม่จะแสดงที่นี่และแจ้งจำนวนใน Sidebar"
            className="rounded-2xl border border-[var(--line)] bg-white py-10"
          />
        ) : (
          <DataTable
            caption="ผู้ลงทะเบียนรออนุมัติ"
            columns={pendingColumns}
            rows={pendingRows}
            numbered
            searchPlaceholder="ค้นหาชื่อ อีเมล Username หรือหน่วยงาน"
            filters={[{ id: "facility", label: "หน่วยงาน", searchable: true }]}
            csvName="ผู้ลงทะเบียนรออนุมัติ-ATACS"
            csvHeaders={["ชื่อ-นามสกุล", "ตำแหน่ง", "Username", "หน่วยงาน"]}
            emptyText={<EmptyHint icon="search" title="ไม่พบผู้ลงทะเบียนที่ตรงกับคำค้นหาหรือหน่วยงาน" description="ลองลบคำค้นหา หรือกด ล้างตัวกรอง เพื่อดูคำขอทั้งหมดที่รออนุมัติ" />}
          />
        )}
      </section>

      <section aria-labelledby="system-users-heading" className="space-y-4">
        <div>
          <h2 id="system-users-heading" className="text-xl font-semibold">ผู้ใช้งานระบบ</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">บัญชีที่อนุมัติแล้วและบัญชีที่ถูกปิดใช้งาน</p>
        </div>

        <DataTable
          caption="ผู้ใช้งานระบบ"
          columns={USER_COLUMNS}
          rows={userRows}
          numbered
          searchPlaceholder="ค้นหาชื่อ อีเมล Username หรือ ThaiD"
          filters={[
            { id: "facility", label: "หน่วยงาน", searchable: true },
            { id: "role", label: "สิทธิ์", options: (["admin", "officer", "viewer"] as const).map((role) => ({ value: roleLabel(role), label: roleLabel(role) })) },
            { id: "status", label: "สถานะ", options: [{ value: "ใช้งานอยู่", label: "ใช้งานอยู่" }, { value: "ปิดใช้งาน", label: "ปิดใช้งาน" }] },
          ]}
          csvName="ผู้ใช้งานระบบ-ATACS"
          csvHeaders={["ชื่อ-นามสกุล", "ตำแหน่ง", "Username", "หน่วยงาน", "สิทธิ์", "สถานะ", "เข้าใช้งานล่าสุด"]}
          emptyText={userRows.length === 0
            ? <EmptyHint icon="users" title="ยังไม่มีผู้ใช้งานที่อนุมัติแล้ว" description="อนุมัติผู้ลงทะเบียนในตารางด้านบน หรือกดปุ่ม เพิ่มผู้ใช้งาน ที่ด้านบนของหน้า" />
            : <EmptyHint icon="search" title="ไม่พบผู้ใช้งานตามเงื่อนไข" description="ลองเปลี่ยนคำค้นหา หน่วยงาน หรือสถานะ หรือกด ล้างตัวกรอง" />}
        />
      </section>
    </div>
  );
}
