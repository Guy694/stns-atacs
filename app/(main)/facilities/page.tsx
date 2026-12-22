import Link from "next/link";

import { StatusBadge } from "@/app/_components/ui/status-badge";
import { getCurrentUser } from "@/lib/auth";
import { listFacilities } from "@/lib/assets";
import { getAssetFacilityScopeIds } from "@/lib/facility-scope";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { AppIcon } from "@/app/_components/ui/icon";
import { PhotoBackdrop } from "@/app/_components/ui/photo-backdrop";
import { sortFacilities } from "@/lib/facility-order";

const COLUMNS: DataTableColumn[] = [
  { id: "name", header: "ชื่อหน่วยบริการ", className: "font-medium" },
  { id: "district", header: "อำเภอ" },
  { id: "type", header: "ประเภท" },
  { id: "assets", header: "ทรัพย์สิน", align: "center", firstDesc: true },
  { id: "hw", header: "IT Hardware", align: "center", firstDesc: true },
  { id: "sw", header: "IT Software", align: "center", firstDesc: true },
  { id: "survey", header: "สถานะข้อมูล", align: "center", firstDesc: true },
  { id: "action", header: "รายละเอียด", align: "right", sortable: false },
];

export default async function FacilitiesPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const facilityScopeIds = getAssetFacilityScopeIds(user);
  if (facilityScopeIds === null) return null;
  const facilities = await listFacilities(
    facilityScopeIds === undefined ? undefined : { facilityIds: facilityScopeIds }
  );

  // ลำดับเริ่มต้น: ตามอำเภอ แล้ว สสจ. → สสอ. → รพท. → รพช. → รพ.สต. ภายในอำเภอ (กดหัวตารางเพื่อเรียงแบบอื่น)
  const districts = [...new Set(facilities.map((f) => f.district_name ?? "ไม่ระบุอำเภอ"))];
  const ordered = districts.flatMap((district) => sortFacilities(facilities.filter((f) => (f.district_name ?? "ไม่ระบุอำเภอ") === district)));

  const totalFacilities = facilities.length;
  const surveyed = facilities.filter((f) => f.has_survey > 0).length;
  const totalAssets = facilities.reduce((s, f) => s + f.asset_count, 0);

  const typeBadge = (typecode: string): "success" | "info" | "primary" | "warning" | "neutral" => {
    if (typecode.includes("รพ.ทั่วไป")) return "success";
    if (typecode.includes("รพ.ชุมชน")) return "info";
    if (typecode.includes("รพ.สต") || typecode.includes("สอน.") || typecode.includes("ศสช.")) return "primary";
    if (typecode.includes("สสจ") || typecode.includes("สสอ")) return "warning";
    return "neutral";
  };

  const rows: DataTableRow[] = ordered.map((f) => {
    const district = f.district_name ?? "ไม่ระบุอำเภอ";
    const surveyLabel = f.has_survey > 0 ? "มีข้อมูล" : "ยังไม่มีข้อมูล";
    const surveyBadge = <StatusBadge tone={f.has_survey > 0 ? "success" : "neutral"}>{surveyLabel}</StatusBadge>;
    const action = (
      <Link
        href={`/facilities/${f.id}`}
        className="inline-flex min-h-8 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--primary-soft)] px-3 text-xs font-medium text-[var(--primary-text)] transition-colors duration-200 hover:bg-[var(--primary-soft-strong)]"
      >
        {f.has_survey > 0 ? "ดูรายละเอียด" : "เริ่มกรอกข้อมูล"}
        <AppIcon name="arrow-right" size={14} />
      </Link>
    );
    return {
      id: f.id,
      search: `${f.name} ${district} ${f.typecode}`,
      filter: { district, type: f.typecode, survey: surveyLabel },
      sort: { name: f.name, district, type: f.typecode, assets: f.asset_count, hw: f.hw_count, sw: f.sw_count, survey: f.has_survey > 0 ? 1 : 0 },
      csv: [f.name, district, f.typecode, f.asset_count, f.hw_count, f.sw_count, surveyLabel],
      cells: {
        name: f.name,
        district: <span className="text-[var(--muted)]">{district}</span>,
        type: <StatusBadge tone={typeBadge(f.typecode)}>{f.typecode}</StatusBadge>,
        assets: f.asset_count,
        hw: <span className="text-emerald-600">{f.hw_count}</span>,
        sw: <span className="text-lime-600">{f.sw_count}</span>,
        survey: surveyBadge,
        action,
      },
      card: (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{f.name}</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">อ.{district} · {f.typecode} · ทรัพย์สิน {f.asset_count} รายการ</p>
            <div className="mt-1.5">{surveyBadge}</div>
          </div>
          {action}
        </div>
      ),
    };
  });

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6">
      {/* Header + summary numbers: one hero panel, the only place with a backdrop photo */}
      <section className="glass-panel relative isolate overflow-hidden rounded-2xl">
        <PhotoBackdrop image="meeting-room" opacity="opacity-[0.12]" fade="left" />
        <div className="px-5 pb-4 pt-5 sm:px-6">
          <h1 data-staff-tour="registry" className="section-title text-2xl font-semibold sm:text-3xl">หน่วยบริการสาธารณสุข</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">จังหวัดสตูล · {totalFacilities} หน่วยงาน</p>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-[var(--line)] border-t border-[var(--line)]">
          <div className="px-4 py-3 sm:px-6">
            <dt className="text-xs font-medium text-[var(--muted)]">หน่วยบริการทั้งหมด</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent-strong)] sm:text-3xl">{totalFacilities.toLocaleString("th-TH")}</dd>
            <dd className="text-xs text-[var(--muted)]">หน่วยงาน</dd>
          </div>
          <div className="px-4 py-3 sm:px-6">
            <dt className="text-xs font-medium text-[var(--muted)]">มีข้อมูลทรัพย์สิน</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent-strong)] sm:text-3xl">{surveyed.toLocaleString("th-TH")}</dd>
            <dd className="text-xs text-[var(--muted)]">
              จาก {totalFacilities} หน่วยงาน ({Math.round((surveyed / (totalFacilities || 1)) * 100)}%)
            </dd>
          </div>
          <div className="px-4 py-3 sm:px-6">
            <dt className="text-xs font-medium text-[var(--muted)]">ทรัพย์สินรวม</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent-strong)] sm:text-3xl">{totalAssets.toLocaleString("th-TH")}</dd>
            <dd className="text-xs text-[var(--muted)]">รายการ (ฮาร์ดแวร์ + ซอฟต์แวร์)</dd>
          </div>
        </dl>
      </section>

      {facilities.length > 0 && (
        <DataTable
          caption="รายการหน่วยบริการสาธารณสุข"
          columns={COLUMNS}
          rows={rows}
          numbered
          searchPlaceholder="ค้นหาชื่อหน่วยบริการ อำเภอ หรือประเภท"
          filters={[
            { id: "district", label: "อำเภอ" },
            { id: "type", label: "ประเภทหน่วยบริการ" },
            { id: "survey", label: "สถานะข้อมูล" },
          ]}
          csvName="หน่วยบริการ-ATACS"
          csvHeaders={["ชื่อหน่วยบริการ", "อำเภอ", "ประเภท", "ทรัพย์สิน", "IT Hardware", "IT Software", "สถานะข้อมูล"]}
          pageSize={25}
        />
      )}

      {facilities.length === 0 && (
        <div className="glass-panel relative isolate flex flex-col items-center justify-center overflow-hidden rounded-2xl py-20 text-center">
          <PhotoBackdrop image="office-desk" opacity="opacity-[0.10]" fade="bottom" />
          <AppIcon name="building" aria-hidden="true" className="mx-auto h-10 w-10 text-[var(--muted)]" />
          <p className="mt-3 font-medium text-[var(--foreground)]">ยังไม่พบข้อมูลหน่วยบริการ</p>
          <p className="mt-1 text-sm text-[var(--muted)]">ไม่สามารถเชื่อมต่อฐานข้อมูลได้</p>
        </div>
      )}
    </div>
  );
}
