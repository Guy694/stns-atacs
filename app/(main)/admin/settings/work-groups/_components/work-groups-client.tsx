"use client";

import { useActionState, useId, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { ActionIconButton } from "@/app/_components/ui/action-icon-button";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { FacilitySelect } from "@/app/_components/ui/facility-select";
import { AppIcon } from "@/app/_components/ui/icon";
import { EmptyState, SummaryCard } from "@/app/(main)/admin/_components/page-hero";
import { compareFacilities } from "@/lib/facility-order";
import { StatusBadge, activeTone } from "@/app/_components/ui/status-badge";
import {
  createFacilityWorkGroupAction,
  toggleFacilityWorkGroupActiveAction,
} from "@/app/(main)/admin/settings/work-groups/actions";
import type {
  FacilityWorkGroupManageRow,
  WorkGroupFacilityOption,
} from "@/lib/facility-work-groups";
import { useEscapeToClose } from "@/app/_components/ui/use-escape-to-close";

type WorkGroupsClientProps = {
  facilities: WorkGroupFacilityOption[];
  workGroups: FacilityWorkGroupManageRow[];
};

function WorkGroupModal({
  facilities,
  onClose,
}: {
  facilities: WorkGroupFacilityOption[];
  onClose: () => void;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const titleId = useId();
  const [error, formAction, pending] = useActionState(
    async (_prev: string | null, formData: FormData) => {
      const result = await createFacilityWorkGroupAction(null, formData);
      if (!result) {
        formRef.current?.reset();
        onClose();
        router.refresh();
      }
      return result;
    },
    null
  );

  const singleFacility = facilities.length === 1 ? facilities[0] : null;
  useEscapeToClose(!pending, onClose);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <button
        type="button"
        aria-label="ปิดหน้าต่างสร้างกลุ่มงาน"
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-lg rounded-2xl bg-[var(--surface-strong)] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-lg font-semibold text-[var(--foreground)]">
              สร้างกลุ่มงาน
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              ใช้ผูกกับหน่วยงานตอนสร้าง token ติดตั้ง ATACS Agent
            </p>
          </div>
          <ActionIconButton icon="close" label="ปิด" onClick={onClose} className="-mr-2 -mt-2 border-transparent bg-transparent" />
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <form ref={formRef} action={formAction} className="mt-5 space-y-4">
          {singleFacility ? (
            <div className="rounded-xl border border-black/10 bg-white/70 px-4 py-3">
              <p className="text-xs text-[var(--muted)]">หน่วยงาน</p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--foreground)]">{singleFacility.name}</p>
              <input type="hidden" name="facilityId" value={singleFacility.id} />
            </div>
          ) : (
            <div>
              <label htmlFor={`${titleId}-facility`} className="text-sm font-medium text-[var(--foreground)]">หน่วยงาน</label>
              <FacilitySelect
                id={`${titleId}-facility`}
                name="facilityId"
                facilities={facilities}
                required
                className="mt-1"
              />
            </div>
          )}

          <label className="block">
            <span className="text-sm font-medium text-[var(--foreground)]">ชื่อกลุ่มงาน</span>
            <input
              name="workGroupName"
              required
              autoFocus
              minLength={2}
              maxLength={150}
              placeholder="เช่น กลุ่มงานไอที / OPD / งานการเงิน"
              className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]"
            />
          </label>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="secondary-action"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={pending}
              className="primary-action"
            >
              <AppIcon name="plus" size={16} />
              {pending ? "กำลังบันทึก..." : "สร้างกลุ่มงาน"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function WorkGroupToggle({ workGroup }: { workGroup: FacilityWorkGroupManageRow }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <ActionIconButton
      icon={workGroup.isActive ? "power-off" : "power-on"}
      tone={workGroup.isActive ? "danger" : "primary"}
      label={workGroup.isActive ? `ปิดใช้งานกลุ่มงาน ${workGroup.workGroupName}` : `เปิดใช้งานกลุ่มงาน ${workGroup.workGroupName}`}
      aria-busy={pending}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await toggleFacilityWorkGroupActiveAction(workGroup.id, !workGroup.isActive);
          router.refresh();
        })
      }
    />
  );
}

const COLUMNS: DataTableColumn[] = [
  { id: "name", header: "กลุ่มงาน", className: "font-medium" },
  { id: "facility", header: "หน่วยงาน" },
  { id: "status", header: "สถานะ" },
  { id: "action", header: "จัดการ", align: "right", sortable: false },
];

export function WorkGroupsClient({ facilities, workGroups }: WorkGroupsClientProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const activeCount = workGroups.filter((group) => group.isActive).length;
  // ลำดับเริ่มต้นตามหน่วยงาน: สสจ. → สสอ. → รพท. → รพช. → รพ.สต.
  const rows = useMemo<DataTableRow[]>(
    () =>
      [...workGroups]
        .sort(
          (a, b) =>
            compareFacilities({ name: a.facilityName, typecode: a.facilityTypeCode }, { name: b.facilityName, typecode: b.facilityTypeCode }) ||
            a.workGroupName.localeCompare(b.workGroupName, "th")
        )
        .map((workGroup) => {
          const statusLabel = workGroup.isActive ? "ใช้งาน" : "ปิด";
          const statusBadge = <StatusBadge tone={activeTone(workGroup.isActive)}>{statusLabel}</StatusBadge>;
          const district = workGroup.districtName ?? "-";
          return {
            id: workGroup.id,
            search: `${workGroup.workGroupName} ${workGroup.facilityName} ${district} ${workGroup.facilityTypeCode}`,
            filter: { facility: workGroup.facilityName, district, status: statusLabel },
            sort: { name: workGroup.workGroupName, facility: workGroup.facilityName, status: workGroup.isActive ? 0 : 1 },
            csv: [workGroup.workGroupName, workGroup.facilityName, district, workGroup.facilityTypeCode, statusLabel],
            cells: {
              name: <span className="text-[var(--foreground)]">{workGroup.workGroupName}</span>,
              facility: (
                <>
                  <p className="font-medium text-[var(--foreground)]">{workGroup.facilityName}</p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {district} · {workGroup.facilityTypeCode}
                  </p>
                </>
              ),
              status: statusBadge,
              action: <WorkGroupToggle workGroup={workGroup} />,
            },
            card: (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{workGroup.workGroupName}</p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {workGroup.facilityName} · {district} · {workGroup.facilityTypeCode}
                  </p>
                  <div className="mt-1.5">{statusBadge}</div>
                </div>
                <WorkGroupToggle workGroup={workGroup} />
              </div>
            ),
          };
        }),
    [workGroups]
  );

  const createButton = (
    <button
      type="button"
      onClick={() => setCreateOpen(true)}
      disabled={facilities.length === 0}
      className="primary-action"
    >
      <AppIcon name="plus" size={16} />
      สร้างกลุ่มงาน
    </button>
  );

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard icon="building" image="office-desk" label="หน่วยงานที่จัดการได้" value={facilities.length.toLocaleString("th-TH")} />
        <SummaryCard icon="users" image="meeting-room" label="กลุ่มงานทั้งหมด" value={workGroups.length.toLocaleString("th-TH")} />
        <SummaryCard icon="power-on" image="it-storage" label="เปิดใช้งาน" value={activeCount.toLocaleString("th-TH")} tone="success" />
      </div>

      <section className="space-y-3" aria-labelledby="work-groups-heading">
        <div>
          <h2 id="work-groups-heading" className="text-lg font-semibold text-[var(--foreground)]">รายการกลุ่มงาน</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            กลุ่มงานเหล่านี้จะแสดงเป็นตัวเลือกตอนสร้าง enrollment token
          </p>
        </div>
        {workGroups.length === 0 ? (
          <>
            <div className="flex justify-end">{createButton}</div>
            <div className="glass-panel overflow-hidden rounded-2xl">
              <EmptyState icon="users" image="meeting-room" title="ยังไม่มีกลุ่มงาน" description="กด “สร้างกลุ่มงาน” เพื่อเริ่มใช้งาน" />
            </div>
          </>
        ) : (
          <DataTable
            caption="รายการกลุ่มงาน"
            columns={COLUMNS}
            rows={rows}
            numbered
            searchPlaceholder="ค้นหากลุ่มงาน หน่วยงาน หรืออำเภอ"
            filters={[
              { id: "facility", label: "หน่วยงาน", searchable: true },
              { id: "district", label: "อำเภอ" },
              { id: "status", label: "สถานะ" },
            ]}
            csvName="กลุ่มงาน-ATACS"
            csvHeaders={["กลุ่มงาน", "หน่วยงาน", "อำเภอ", "ประเภทหน่วยงาน", "สถานะ"]}
            emptyText="ไม่พบกลุ่มงานตามเงื่อนไข"
            toolbar={createButton}
          />
        )}
      </section>

      {createOpen ? <WorkGroupModal facilities={facilities} onClose={() => setCreateOpen(false)} /> : null}
    </>
  );
}
