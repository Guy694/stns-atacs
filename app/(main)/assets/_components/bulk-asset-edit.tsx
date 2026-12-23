"use client";

// E1: เลือกหลายรายการในทะเบียน แล้วกำหนดประเภทการนำเข้าข้อมูลเงิน / แหล่งเงิน / วิธีการได้มา พร้อมกัน
// ช่องติ๊กอยู่ในแถวที่ server เรนเดอร์ (<BulkAssetCheckbox>) แถบนี้อ่านค่าที่ติ๊กจาก DOM ภายใน scope เดียวกัน
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { bulkUpdateAssetsAction } from "@/app/(main)/assets/actions";
import { confirmAction, showError } from "@/app/_components/ui/confirm";
import { AppIcon } from "@/app/_components/ui/icon";
import { toast } from "@/app/_components/ui/toast";
import { BULK_ASSET_FIELDS, BULK_ASSET_LIMIT } from "@/lib/asset-bulk";

const SELECTOR = "input[data-bulk-asset]";

function checkedBoxes(scope: string) {
  return [...document.querySelectorAll<HTMLInputElement>(`[data-bulk-scope="${scope}"] ${SELECTOR}`)].filter((box) => box.checked);
}

/** ช่องติ๊กของแต่ละแถว (ใช้ได้ใน server component) */
export function BulkAssetCheckbox({ assetId, assetName }: { assetId: number; assetName: string }) {
  return (
    <input
      type="checkbox"
      data-bulk-asset
      value={assetId}
      aria-label={`เลือก ${assetName}`}
      className="h-5 w-5 cursor-pointer accent-[var(--accent-strong)]"
    />
  );
}

/** ติ๊กทั้งหมดในหน้านี้ (หัวตาราง) */
export function BulkSelectAll({ scope }: { scope: string }) {
  return (
    <input
      type="checkbox"
      aria-label="เลือกทุกรายการในหน้านี้"
      className="h-5 w-5 cursor-pointer accent-[var(--accent-strong)]"
      onChange={(event) => {
        const checked = event.target.checked;
        // ติ๊กเฉพาะช่องที่มองเห็น (ตารางบนจอใหญ่ หรือการ์ดบนมือถือ) ไม่ให้นับซ้ำ
        for (const box of document.querySelectorAll<HTMLInputElement>(`[data-bulk-scope="${scope}"] ${SELECTOR}`)) {
          if (box.offsetParent !== null) box.checked = checked;
        }
        document.dispatchEvent(new Event("bulk-asset-change"));
      }}
    />
  );
}

export function BulkAssetBar({ scope }: { scope: string }) {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const update = () => setCount(new Set(checkedBoxes(scope).map((box) => box.value)).size);
    const onChange = (event: Event) => {
      if (event.type === "bulk-asset-change" || (event.target instanceof HTMLInputElement && event.target.matches(SELECTOR))) update();
    };
    document.addEventListener("change", onChange);
    document.addEventListener("bulk-asset-change", onChange);
    update();
    return () => {
      document.removeEventListener("change", onChange);
      document.removeEventListener("bulk-asset-change", onChange);
    };
  }, [scope]);

  function clearSelection() {
    for (const box of document.querySelectorAll<HTMLInputElement>(`[data-bulk-scope="${scope}"] input[type=checkbox]`)) box.checked = false;
    setCount(0);
    setOpen(false);
  }

  async function submit() {
    const ids = [...new Set(checkedBoxes(scope).map((box) => box.value))];
    const chosen = BULK_ASSET_FIELDS.filter((field) => values[field.name]);
    if (chosen.length === 0) {
      await showError("กรุณาเลือกข้อมูลที่จะเปลี่ยนอย่างน้อย 1 ช่อง", "ยังไม่ได้เลือกข้อมูล");
      return;
    }
    const summary = chosen.map((field) => `${field.title}: ${field.options.find((option) => option.value === values[field.name])?.label}`).join("\n");
    const confirmed = await confirmAction({
      title: `แก้ไข ${ids.length.toLocaleString("th-TH")} รายการ ?`,
      text: `${summary}\n\nช่องอื่นของครุภัณฑ์ไม่เปลี่ยน ระบบบันทึกประวัติการแก้ไขทุกรายการ`,
      confirmText: "บันทึก",
    });
    if (!confirmed) return;
    const form = new FormData();
    for (const id of ids) form.append("assetIds", id);
    for (const field of chosen) form.set(field.name, values[field.name]);
    startTransition(async () => {
      const result = await bulkUpdateAssetsAction(form);
      if (!result.ok) {
        await showError(result.message, "บันทึกไม่สำเร็จ");
        return;
      }
      toast.success(result.message);
      clearSelection();
      setValues({});
      router.refresh();
    });
  }

  if (count === 0) {
    return (
      <p className="flex items-center gap-2 px-1 text-xs text-[var(--muted)]">
        <AppIcon name="check" size={14} aria-hidden="true" /> ติ๊กเลือกหลายรายการเพื่อกำหนดประเภทเงิน แหล่งเงิน หรือวิธีการได้มาพร้อมกัน
      </p>
    );
  }

  const tooMany = count > BULK_ASSET_LIMIT;
  return (
    <div role="region" aria-label="แก้ไขหลายรายการ" data-staff-tour="bulk-edit" className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 rounded-2xl border border-[var(--accent-strong)]/40 bg-white p-3 shadow-[0_12px_32px_-12px_rgba(15,63,107,0.45)] lg:bottom-4 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold text-[var(--foreground)]">เลือกแล้ว {count.toLocaleString("th-TH")} รายการ</p>
        <button type="button" onClick={clearSelection} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm text-[var(--primary-text)] hover:bg-[var(--primary-soft)]">
          <AppIcon name="close" size={14} aria-hidden="true" /> ยกเลิกการเลือก
        </button>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="primary-action ml-auto gap-2" disabled={tooMany}>
            <AppIcon name="pencil" size={16} aria-hidden="true" /> แก้หลายรายการ
          </button>
        )}
      </div>
      {tooMany && <p role="alert" className="mt-2 text-sm text-[var(--state-danger-fg)]">เลือกได้ไม่เกิน {BULK_ASSET_LIMIT} รายการต่อครั้ง</p>}
      {open && !tooMany && (
        <div className="mt-3 grid gap-3 border-t border-[var(--line)] pt-3 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto] lg:items-end">
          {BULK_ASSET_FIELDS.map((field) => (
            <label key={field.name} className="filter-label">
              {field.title}
              <select
                className="filter-control w-full min-h-11 lg:min-h-10"
                value={values[field.name] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [field.name]: event.target.value }))}
              >
                <option value="">— ไม่เปลี่ยน —</option>
                {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          ))}
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className="secondary-action">ปิด</button>
            <button type="button" onClick={submit} disabled={pending} className="primary-action gap-2 disabled:opacity-50">
              <AppIcon name="check" size={16} aria-hidden="true" /> {pending ? "กำลังบันทึก…" : "บันทึก"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
