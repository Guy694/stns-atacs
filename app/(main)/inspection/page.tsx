import Link from "next/link";
import { redirect } from "next/navigation";

import { AppIcon } from "@/app/_components/ui/icon";
import { EmptyHint } from "@/app/_components/ui/empty-hint";
import { ActionIconLink } from "@/app/_components/ui/action-icon-button";
import { PhotoBackdrop } from "@/app/_components/ui/photo-backdrop";
import { StatusBadge } from "@/app/_components/ui/status-badge";
import { getCurrentUser } from "@/lib/auth";
import { formatThaiDate } from "@/lib/date-format";
import { listInspections } from "@/lib/inspection";
import { inspectionDeadline } from "@/lib/inspection-progress";
import { listFacilities } from "@/lib/assets";
import { getFacilityScopeId } from "@/lib/facility-scope";
import { canManageFacility } from "@/lib/permissions";
import { hasPermission } from "@/lib/role-permissions";
import { listFacilityWorkGroups } from "@/lib/facility-work-groups";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import NewInspectionForm from "./_components/new-inspection-form";

const COLUMNS: DataTableColumn[] = [
  { id: "round", header: "รอบการตรวจนับ", className: "font-medium" },
  { id: "facility", header: "หน่วยบริการ" },
  { id: "dates", header: "ช่วงวันที่", firstDesc: true },
  { id: "inspectedBy", header: "ผู้เปิดรอบ" },
  { id: "status", header: "สถานะ" },
  { id: "progress", header: "เช็คแล้ว/ทั้งหมด", firstDesc: true },
  { id: "action", header: <span className="sr-only">การดำเนินการ</span>, label: "การดำเนินการ", align: "right", sortable: false },
];

export default async function InspectionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const canViewInspection = await hasPermission(user.role, "inspection.view");
  if (!canViewInspection) redirect("/dashboard");
  const canMutate = user.role !== "viewer" && (await hasPermission(user.role, "inspection.create"));

  const params = await searchParams;
  const view = canMutate && params["view"] === "new" ? "new" : "list";
  const facilityScopeId = getFacilityScopeId(user);
  if (facilityScopeId === null) redirect("/profile");

  const [inspections, facilities, workGroups] = await Promise.all([
    listInspections(facilityScopeId),
    listFacilities(facilityScopeId ? { facilityId: facilityScopeId } : undefined),
    listFacilityWorkGroups(facilityScopeId || undefined),
  ]);
  const facilitiesForForm = facilityScopeId
    ? facilities.filter((facility) => canManageFacility(user, facility.id))
    : facilities;
  const rows: DataTableRow[] = inspections.map((ins) => {
    const pct = ins.totalItems > 0 ? Math.round((ins.checkedItems / ins.totalItems) * 100) : 0;
    const statusLabel = ins.roundStatus === "Closed" ? "ปิดรอบแล้ว" : ins.remainingItems === 0 ? "ตรวจครบแล้ว" : "ยังตรวจไม่ครบ";
    const statusBadge = ins.roundStatus === "Closed" ? (
      <StatusBadge tone="neutral">ปิดรอบแล้ว</StatusBadge>
    ) : ins.remainingItems === 0 ? (
      <StatusBadge tone="success">ตรวจครบแล้ว</StatusBadge>
    ) : (
      <StatusBadge tone="warning">คงเหลือ {ins.remainingItems.toLocaleString("th-TH")}</StatusBadge>
    );
    const deadline = inspectionDeadline({ startDate: ins.startDate || ins.inspectedAt, roundStatus: ins.roundStatus });
    const deadlineNote = deadline.state === "closed" || !deadline.dueDate ? null : (
      <p className={`mt-1 text-xs ${deadline.state === "overdue" ? "font-semibold text-rose-700" : deadline.state === "due-soon" ? "text-amber-700" : "text-[var(--muted)]"}`}>
        ส่งรายงานภายใน {formatThaiDate(deadline.dueDate)}{deadline.state === "overdue" ? " (เกินกำหนด)" : ""}
      </p>
    );
    const dates = `${ins.startDate ? formatThaiDate(ins.startDate) : "-"} - ${ins.endDate ? formatThaiDate(ins.endDate) : "-"}`;
    const progressBar = (
      <div className="flex items-center gap-2">
        <div className="flex-1 h-2 rounded-full bg-[var(--primary-soft)] overflow-hidden w-20">
          <div
            className="h-full rounded-full"
            style={{
              width: pct + "%",
              background: pct >= 90 ? "var(--accent)" : pct >= 70 ? "var(--warning)" : "var(--danger)",
            }}
          />
        </div>
        <span className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
          {ins.checkedItems}/{ins.totalItems}
        </span>
      </div>
    );
    const actions = (
      <div className="flex items-center justify-end gap-2">
        <ActionIconLink href={"/inspection/" + ins.id} icon="eye" tone="primary" label={`ดูรายละเอียด ${ins.roundName}`} />
        {canMutate && ins.roundStatus !== "Closed" && (
          <ActionIconLink
            href={`/inspection/${ins.id}?delete=1#delete-round`}
            icon="trash"
            tone="danger"
            label={`ยกเลิก / ลบรอบ ${ins.roundName}`}
          />
        )}
      </div>
    );
    return {
      id: ins.id,
      search: [ins.roundName, ins.workGroupName, ins.facilityName, ins.districtName, ins.inspectedBy, ins.note].filter(Boolean).join(" "),
      filter: { status: statusLabel, district: ins.districtName, facility: ins.facilityName },
      sort: {
        round: ins.roundName,
        facility: ins.facilityName,
        dates: ins.startDate || ins.inspectedAt,
        inspectedBy: ins.inspectedBy,
        // ยังตรวจไม่ครบ → ตรวจครบแล้ว → ปิดรอบแล้ว
        status: ins.roundStatus === "Closed" ? 2 : ins.remainingItems === 0 ? 1 : 0,
        progress: ins.totalItems > 0 ? ins.checkedItems / ins.totalItems : 0,
      },
      csv: [
        ins.roundName,
        ins.workGroupName || "",
        formatThaiDate(ins.inspectedAt),
        ins.facilityName,
        ins.districtName,
        dates,
        ins.inspectedBy,
        ins.roundStatus === "Closed" || ins.remainingItems === 0 ? statusLabel : `คงเหลือ ${ins.remainingItems}`,
        ins.checkedItems,
        ins.totalItems,
        ins.foundItems,
        ins.missingItems,
      ],
      cells: {
        round: (
          <>
            {ins.roundName}
            {ins.workGroupName && <p className="mt-1 text-xs font-medium text-[var(--primary-text)]">{ins.workGroupName}</p>}
            <p className="mt-1 text-xs font-normal" style={{ color: "var(--muted)" }}>
              เปิดเมื่อ {formatThaiDate(ins.inspectedAt)}
            </p>
          </>
        ),
        facility: (
          <>
            {ins.facilityName}
            <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>อ.{ins.districtName}</p>
          </>
        ),
        dates: <span style={{ color: "var(--muted)" }}>{dates}</span>,
        inspectedBy: <span style={{ color: "var(--muted)" }}>{ins.inspectedBy}</span>,
        status: (
          <>
            {statusBadge}
            {deadlineNote}
          </>
        ),
        progress: (
          <>
            {progressBar}
            <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
              พบ {ins.foundItems} · ไม่พบ {ins.missingItems}
            </p>
          </>
        ),
        action: actions,
      },
      card: (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-snug">{ins.roundName}</p>
            {ins.workGroupName && <p className="mt-0.5 text-xs font-medium text-[var(--primary-text)]">{ins.workGroupName}</p>}
            <p className="mt-0.5 text-xs text-[var(--muted)]">{ins.facilityName} · อ.{ins.districtName}</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">{dates} · โดย {ins.inspectedBy}</p>
            <div className="mt-1.5">{statusBadge}</div>
            {deadlineNote}
            <div className="mt-2">{progressBar}</div>
            <p className="mt-1 text-xs text-[var(--muted)]">พบ {ins.foundItems} · ไม่พบ {ins.missingItems}</p>
          </div>
          {actions}
        </div>
      ),
    };
  });

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6">
      {/* Header */}
      <div className="relative isolate flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-5 py-5 sm:px-6">
        <PhotoBackdrop image="it-storage" fade="left" />
        <div>
          <h1 data-staff-tour="inspection" className="flex items-center gap-2 text-2xl font-bold" style={{ color: "var(--foreground)" }}>
            <AppIcon name="clipboard-check" className="h-6 w-6 text-[var(--primary)]" /> ตรวจนับทรัพย์สิน
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
            เปิดรอบตรวจนับตามช่วงวันที่ และติดตามรายการที่ตรวจแล้วกับรายการคงเหลือของแต่ละหน่วยบริการ
          </p>
        </div>
        <div data-staff-tour="inspection-new" className="flex flex-wrap gap-2">
          <Link href="/inspection/coverage" className="secondary-action gap-2">
            <AppIcon name="layers" className="h-4 w-4" /> ความครอบคลุมประจำปี
          </Link>
          {canMutate && view !== "new" && (
            <Link
              href="/inspection?view=new"
              className="primary-action"
            >
              <AppIcon name="plus" className="h-4 w-4" /> เริ่มรอบตรวจนับใหม่
            </Link>
          )}
        </div>
      </div>

      {!canMutate && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          บัญชี Viewer เข้าดูผลการตรวจนับได้ แต่ไม่สามารถเริ่มรอบตรวจนับใหม่
        </div>
      )}

      {/* New form */}
      {view === "new" && (
        <div className="glass-panel rounded-2xl p-6">
          <h2 className="text-lg font-bold mb-4" style={{ color: "var(--foreground)" }}>
            เริ่มรอบตรวจนับใหม่
          </h2>
          <NewInspectionForm facilities={facilitiesForForm} workGroups={workGroups} />
        </div>
      )}

      {/* List */}
      {view !== "new" && (inspections.length === 0 ? (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="relative isolate overflow-hidden py-16 text-center" style={{ color: "var(--muted)" }}>
            <PhotoBackdrop image="office-desk" fade="bottom" />
            <EmptyHint
              icon="clipboard-check"
              title="ยังไม่มีรอบการตรวจนับ"
              description={canMutate
                ? "เริ่มรอบแรกโดยเลือกหน่วยงาน กลุ่มงาน ช่วงวันที่ และคณะกรรมการตรวจนับ ระบบจะดึงครุภัณฑ์ที่ยังอยู่ในทะเบียนมาให้ตรวจ"
                : "รอบตรวจนับจะแสดงที่นี่เมื่อเจ้าหน้าที่ของหน่วยงานเปิดรอบ ดูรายการที่ยังไม่อยู่ในรอบได้ที่หน้าความครอบคลุมประจำปี"}
              actions={[
                ...(canMutate ? [{ href: "/inspection?view=new", label: "เริ่มรอบตรวจนับใหม่", icon: "plus" as const, primary: true }] : []),
                { href: "/inspection/coverage", label: "ดูความครอบคลุมประจำปี", icon: "layers" as const },
              ]}
            />
          </div>
        </div>
      ) : (
        <DataTable
          caption="รายการรอบตรวจนับทรัพย์สิน"
          columns={COLUMNS}
          rows={rows}
          numbered
          searchPlaceholder="ค้นหาชื่อรอบ / หน่วยบริการ / อำเภอ / ผู้เปิดรอบ"
          filters={[
            { id: "status", label: "สถานะรอบตรวจ", options: [
              { value: "ยังตรวจไม่ครบ", label: "ยังตรวจไม่ครบ" },
              { value: "ตรวจครบแล้ว", label: "ตรวจครบแล้ว" },
              { value: "ปิดรอบแล้ว", label: "ปิดรอบแล้ว" },
            ] },
            { id: "district", label: "อำเภอ" },
            { id: "facility", label: "หน่วยบริการ", searchable: true },
          ]}
          csvName="รอบตรวจนับ-ATACS"
          csvHeaders={["รอบการตรวจนับ", "กลุ่มงาน", "เปิดเมื่อ", "หน่วยบริการ", "อำเภอ", "ช่วงวันที่", "ผู้เปิดรอบ", "สถานะ", "เช็คแล้ว", "ทั้งหมด", "พบ", "ไม่พบ"]}
          emptyText={<EmptyHint icon="search" title="ไม่พบรอบตรวจนับที่ตรงกับคำค้นหาหรือตัวกรอง" description="ลองลบคำค้นหา หรือกด ล้างตัวกรอง เพื่อดูทุกรอบ" />}
        />
      ))}
    </div>
  );
}
