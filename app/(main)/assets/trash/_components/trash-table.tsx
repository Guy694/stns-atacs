"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { restoreAssetAction } from "@/app/(main)/assets/actions";
import { ActionIconButton } from "@/app/_components/ui/action-icon-button";
import { confirmAction, showError } from "@/app/_components/ui/confirm";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { EmptyHint } from "@/app/_components/ui/empty-hint";
import { toast } from "@/app/_components/ui/toast";
import type { DeletedAssetRow } from "@/lib/assets";

export type TrashRow = DeletedAssetRow & { deletedAtLabel: string };

const COLUMNS: DataTableColumn[] = [
  { id: "reg", header: "เลขครุภัณฑ์" },
  { id: "name", header: "ชื่อ", className: "font-medium" },
  { id: "facility", header: "หน่วยงาน" },
  { id: "deleted", header: "ลบเมื่อ", firstDesc: true, className: "whitespace-nowrap tabular-nums" },
  { id: "by", header: "ลบโดย" },
  { id: "action", header: "การจัดการ", align: "center", sortable: false, className: "w-24" },
];

export function TrashTable({ rows, canRestore }: { rows: TrashRow[]; canRestore: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<number | null>(null);

  const tableRows = useMemo<DataTableRow[]>(() => {
    async function restore(row: TrashRow) {
      const label = `${row.assetNumber ? `${row.assetNumber} ` : ""}${row.assetName}`.trim();
      const confirmed = await confirmAction({
        title: `กู้คืน "${label}" ?`,
        text: "ทรัพย์สินจะกลับไปอยู่ในทะเบียน รายงาน และหน้าหน่วยงานตามเดิม",
        confirmText: "กู้คืน",
      });
      if (!confirmed) return;
      setBusyId(row.id);
      startTransition(async () => {
        const error = await restoreAssetAction(row.id);
        setBusyId(null);
        if (error) {
          await showError(error, "กู้คืนทรัพย์สินไม่สำเร็จ");
          return;
        }
        toast.success(`กู้คืน ${label} แล้ว`);
        router.refresh();
      });
    }

    return rows.map((row) => {
      const reg = row.assetNumber || row.assetRegistrationNo || "";
      const facility = `${row.facilityName}${row.districtName ? ` · อ.${row.districtName}` : ""}`;
      const restoreButton = canRestore ? (
        <ActionIconButton
          icon="undo"
          tone="primary"
          label={busyId === row.id ? `กำลังกู้คืน ${row.assetName}…` : `กู้คืน ${row.assetName}`}
          onClick={() => restore(row)}
          disabled={pending}
        />
      ) : (
        <span className="text-xs text-[var(--muted)]">-</span>
      );
      return {
        id: row.id,
        search: `${reg} ${row.assetName} ${row.facilityName} ${row.districtName ?? ""} ${row.deletedBy ?? ""}`,
        filter: { facility: row.facilityName, by: row.deletedBy || "-" },
        sort: {
          reg: reg || null,
          name: row.assetName,
          facility: row.facilityName,
          deleted: row.deletedAt,
          by: row.deletedBy || null,
        },
        csv: [reg || `#${row.id}`, row.assetName || "-", facility, row.deletedAtLabel, row.deletedBy || "-"],
        cells: {
          reg: <span className="font-mono text-xs">{reg || <span className="text-[var(--muted)]">#{row.id}</span>}</span>,
          name: row.assetName || "-",
          facility: (
            <>
              {row.facilityName}
              {row.districtName && <p className="text-xs text-[var(--muted)]">อ.{row.districtName}</p>}
            </>
          ),
          deleted: row.deletedAtLabel,
          by: row.deletedBy || "-",
          action: restoreButton,
        },
        card: (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold leading-snug">{row.assetName || "-"}</p>
              <p className="mt-0.5 break-all font-mono text-xs text-[var(--muted)]">{reg || `#${row.id}`}</p>
              <p className="mt-1 text-xs">{facility}</p>
              <p className="text-xs text-[var(--muted)]">ลบเมื่อ {row.deletedAtLabel}{row.deletedBy ? ` · โดย ${row.deletedBy}` : ""}</p>
            </div>
            {restoreButton}
          </div>
        ),
      };
    });
  }, [rows, canRestore, busyId, pending, router]);

  return (
    <DataTable
      caption="รายการทรัพย์สินในถังขยะ"
      columns={COLUMNS}
      rows={tableRows}
      initialSort={{ key: "deleted", dir: "desc" }}
      searchPlaceholder="ค้นหาเลขครุภัณฑ์ ชื่อ หน่วยงาน หรือผู้ลบ"
      filters={[
        { id: "facility", label: "หน่วยงาน", searchable: true },
        { id: "by", label: "ลบโดย" },
      ]}
      csvName="ถังขยะทรัพย์สิน-ATACS"
      csvHeaders={["เลขครุภัณฑ์", "ชื่อ", "หน่วยงาน", "ลบเมื่อ", "ลบโดย"]}
      emptyText={<EmptyHint icon="search" title="ไม่พบรายการที่ตรงกับคำค้นหาหรือตัวกรอง" description="ลองลบคำค้นหา หรือกด ล้างตัวกรอง" />}
      bare
    />
  );
}
