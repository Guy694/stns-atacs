"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition, useId } from "react";

import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { StatusBadge, activeTone } from "@/app/_components/ui/status-badge";
import { ActionIconButton } from "@/app/_components/ui/action-icon-button";
import { AppIcon } from "@/app/_components/ui/icon";
import { EmptyState } from "@/app/(main)/admin/_components/page-hero";
import { facilityTypeRank, sortFacilities } from "@/lib/facility-order";
import { createFacilityAction, toggleFacilityActiveAction, updateFacilityAction } from "../actions";
import type { FacilityAdminRow } from "@/lib/assets";

const TYPECODES = ["รพ.ทั่วไป", "รพ.ชุมชน", "รพ.สต.", "ศสช.", "สสจ.", "สสอ.", "สอน."];
const DISTRICTS = ["เมืองสตูล", "ควนโดน", "ควนกาหลง", "ท่าแพ", "ละงู", "ทุ่งหว้า", "มะนัง"];

function FacilityModal({
  mode,
  facility,
  onClose,
}: {
  mode: "create" | "edit";
  facility?: FacilityAdminRow;
  onClose: () => void;
}) {
  const fieldId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const action = mode === "create" ? createFacilityAction : updateFacilityAction;

  const [error, formAction, pending] = useActionState(
    async (prev: string | null, fd: FormData) => {
      const res = await action(prev, fd);
      if (!res) { onClose(); formRef.current?.reset(); }
      return res;
    },
    null
  );

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby={`${fieldId}-title`} className="relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-[var(--surface-strong)] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id={`${fieldId}-title`} className="text-lg font-semibold">{mode === "create" ? "เพิ่มหน่วยงานใหม่" : `แก้ไข: ${facility?.name}`}</h2>
          <ActionIconButton icon="close" label="ปิดหน้าต่างหน่วยงาน" onClick={onClose} className="-mr-2 border-transparent bg-transparent" />
        </div>

        {error && <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}

        <form ref={formRef} action={formAction} className="mt-4 space-y-3">
          {mode === "edit" && <input type="hidden" name="id" value={facility?.id} />}

          <div>
            <label htmlFor={`${fieldId}-name`} className="block text-sm font-medium">ชื่อหน่วยงาน <span className="text-rose-500">*</span></label>
            <input id={`${fieldId}-name`} name="name" defaultValue={facility?.name ?? ""} required
              className="mt-1 w-full rounded-xl border border-black/10 bg-white/80 px-3 py-2 text-sm outline-none focus:border-[var(--accent)]" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${fieldId}-typecode`} className="block text-sm font-medium">ประเภท <span className="text-rose-500">*</span></label>
              <select id={`${fieldId}-typecode`} name="typecode" defaultValue={facility?.typecode ?? "รพ.สต."} required
                className="mt-1 w-full rounded-xl border border-black/10 bg-white/80 px-3 py-2 text-sm outline-none focus:border-[var(--accent)]">
                {TYPECODES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={`${fieldId}-districtName`} className="block text-sm font-medium">อำเภอ <span className="text-rose-500">*</span></label>
              <select id={`${fieldId}-districtName`} name="districtName" defaultValue={facility?.district_name ?? ""} required
                className="mt-1 w-full rounded-xl border border-black/10 bg-white/80 px-3 py-2 text-sm outline-none focus:border-[var(--accent)]">
                <option value="">-- เลือกอำเภอ --</option>
                {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="facility-asset-code-prefix">รหัสหน่วยงานสำหรับเลขครุภัณฑ์</label>
            <input id="facility-asset-code-prefix" name="assetCodePrefix" maxLength={30} defaultValue={facility?.asset_code_prefix ?? ""} placeholder="เช่น สสจ."
              className="mt-1 w-full rounded-xl border border-black/10 bg-white/80 px-3 py-2 text-sm outline-none focus:border-[var(--accent)]" />
            <p className="mt-1 text-xs text-[var(--muted)]">ใช้เป็นค่าเริ่มต้นเมื่อเพิ่มครุภัณฑ์ใหม่ของหน่วยงานนี้ เช่น สสจ. + 123 = สสจ.123</p>
          </div>

          <div>
            <label htmlFor={`${fieldId}-tambon`} className="block text-sm font-medium">ตำบล</label>
            <input id={`${fieldId}-tambon`} name="tambon" defaultValue={facility?.tambon ?? ""}
              className="mt-1 w-full rounded-xl border border-black/10 bg-white/80 px-3 py-2 text-sm outline-none focus:border-[var(--accent)]" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${fieldId}-lat`} className="block text-sm font-medium">ละติจูด (lat)</label>
              <input id={`${fieldId}-lat`} name="lat" type="number" step="any" defaultValue={facility?.lat ?? ""}
                className="mt-1 w-full rounded-xl border border-black/10 bg-white/80 px-3 py-2 text-sm font-mono outline-none focus:border-[var(--accent)]" />
            </div>
            <div>
              <label htmlFor={`${fieldId}-lon`} className="block text-sm font-medium">ลองจิจูด (lon)</label>
              <input id={`${fieldId}-lon`} name="lon" type="number" step="any" defaultValue={facility?.lon ?? ""}
                className="mt-1 w-full rounded-xl border border-black/10 bg-white/80 px-3 py-2 text-sm font-mono outline-none focus:border-[var(--accent)]" />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="secondary-action">
              ยกเลิก
            </button>
            <button type="submit" disabled={pending} className="primary-action">
              <AppIcon name={mode === "create" ? "plus" : "check"} size={16} />
              {pending ? "กำลังบันทึก…" : mode === "create" ? "เพิ่มหน่วยงาน" : "บันทึก"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FacilityActions({ f, canToggleActive }: { f: FacilityAdminRow; canToggleActive: boolean }) {
  const [editOpen, setEditOpen] = useState(false);
  const [togglePending, startToggle] = useTransition();

  return (
    <>
      <div className="inline-flex gap-2">
        <ActionIconButton icon="pencil" tone="primary" label={`แก้ไข ${f.name}`} onClick={() => setEditOpen(true)} />
        {canToggleActive && (
          <ActionIconButton
            icon={f.is_active ? "power-off" : "power-on"}
            tone={f.is_active ? "danger" : "primary"}
            label={f.is_active ? `ปิดใช้งาน ${f.name}` : `เปิดใช้งาน ${f.name}`}
            aria-busy={togglePending}
            disabled={togglePending}
            onClick={() => startToggle(() => toggleFacilityActiveAction(f.id, !f.is_active))}
          />
        )}
      </div>
      {editOpen && <FacilityModal mode="edit" facility={f} onClose={() => setEditOpen(false)} />}
    </>
  );
}

const COLUMNS: DataTableColumn[] = [
  { id: "name", header: "ชื่อหน่วยงาน" },
  { id: "typecode", header: "ประเภท", className: "text-xs" },
  { id: "district", header: "อำเภอ", className: "text-xs" },
  { id: "assets", header: "ทรัพย์สิน", align: "center", firstDesc: true, className: "text-xs font-medium tabular-nums" },
  { id: "status", header: "สถานะ" },
  { id: "action", header: "จัดการ", align: "right", sortable: false },
];

export function FacilitiesClient({
  facilities,
  canCreate,
  canToggleActive,
}: {
  facilities: FacilityAdminRow[];
  canCreate: boolean;
  canToggleActive: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(false);

  // ลำดับเริ่มต้น: สสจ. → สสอ. → รพท. → รพช. → รพ.สต. (ก่อนผู้ใช้กดเรียงคอลัมน์)
  const rows = useMemo<DataTableRow[]>(
    () =>
      sortFacilities(facilities).map((f) => {
        const statusLabel = f.is_active ? "ใช้งาน" : "ปิด";
        const statusBadge = <StatusBadge tone={activeTone(!!f.is_active)}>{statusLabel}</StatusBadge>;
        const district = f.district_name ?? "";
        return {
          id: f.id,
          search: `${f.name} ${f.tambon ?? ""} ${district} ${f.typecode}`,
          filter: { district: district || null, typecode: f.typecode, status: statusLabel },
          sort: { name: f.name, typecode: facilityTypeRank(f), district: district || null, assets: Number(f.asset_count), status: f.is_active ? 0 : 1 },
          csv: [f.name, f.tambon || "–", f.typecode, district, Number(f.asset_count), statusLabel],
          cells: {
            name: (
              <>
                <p className="font-medium text-sm">{f.name}</p>
                <p className="text-xs text-[var(--muted)]">{f.tambon || "–"}</p>
              </>
            ),
            typecode: f.typecode,
            district,
            assets: f.asset_count,
            status: statusBadge,
            action: <FacilityActions f={f} canToggleActive={canToggleActive} />,
          },
          card: (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold leading-snug">{f.name}</p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {f.typecode}{district ? ` · อ.${district}` : ""}{f.tambon ? ` · ต.${f.tambon}` : ""} · ทรัพย์สิน {f.asset_count} รายการ
                </p>
                <div className="mt-1.5">{statusBadge}</div>
              </div>
              <FacilityActions f={f} canToggleActive={canToggleActive} />
            </div>
          ),
        };
      }),
    [facilities, canToggleActive]
  );

  return (
    <>
      {facilities.length === 0 ? (
        <div className="flex flex-col gap-3">
          {canCreate && (
            <div className="flex justify-end">
              <button type="button" onClick={() => setCreateOpen(true)} className="primary-action">
                <AppIcon name="plus" size={16} />
                เพิ่มหน่วยงาน
              </button>
            </div>
          )}
          <div className="glass-panel overflow-hidden rounded-2xl">
            <EmptyState icon="building" title="ไม่พบหน่วยงาน" description="ยังไม่มีหน่วยงานในระบบ" />
          </div>
        </div>
      ) : (
        <DataTable
          caption="รายการหน่วยงาน"
          columns={COLUMNS}
          rows={rows}
          numbered
          searchPlaceholder="ค้นหาชื่อหน่วยงาน ตำบล หรืออำเภอ"
          filters={[
            { id: "district", label: "อำเภอ", options: DISTRICTS.map((d) => ({ value: d, label: d })) },
            { id: "typecode", label: "ประเภท" },
            { id: "status", label: "สถานะ" },
          ]}
          csvName="หน่วยงาน-ATACS"
          csvHeaders={["ชื่อหน่วยงาน", "ตำบล", "ประเภท", "อำเภอ", "ทรัพย์สิน", "สถานะ"]}
          emptyText="ไม่พบหน่วยงาน — ลองเปลี่ยนคำค้นหาหรืออำเภอ"
          toolbar={
            canCreate ? (
              <button type="button" onClick={() => setCreateOpen(true)} className="primary-action">
                <AppIcon name="plus" size={16} />
                เพิ่มหน่วยงาน
              </button>
            ) : undefined
          }
        />
      )}

      {createOpen && <FacilityModal mode="create" onClose={() => setCreateOpen(false)} />}
    </>
  );
}
