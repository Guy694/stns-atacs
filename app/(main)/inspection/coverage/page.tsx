import Link from "next/link";
import { redirect } from "next/navigation";

import { InspectionProgressPanel } from "@/app/_components/work-panels";
import { AppIcon } from "@/app/_components/ui/icon";
import { EmptyHint } from "@/app/_components/ui/empty-hint";
import { StatusBadge } from "@/app/_components/ui/status-badge";
import { FacilitySelect } from "@/app/_components/ui/facility-select";
import { PhotoBackdrop } from "@/app/_components/ui/photo-backdrop";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { listFacilities } from "@/lib/assets";
import { assetStatusLabel, assetStatusTone } from "@/lib/asset-status";
import { fiscalYearOf } from "@/lib/asset-valuation";
import { getCurrentUser } from "@/lib/auth";
import { getInspectionProgress, listUncoveredAssets } from "@/lib/dashboard-work";
import { getAssetFacilityScopeIds } from "@/lib/facility-scope";
import { hasPermission } from "@/lib/role-permissions";
import { todayBangkok } from "@/lib/local-date";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const read = (params: Record<string, string | string[] | undefined>, key: string) => {
  const value = params[key];
  return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
};

const UNCOVERED_COLUMNS: DataTableColumn[] = [
  { id: "number", header: "เลขครุภัณฑ์", className: "font-mono text-xs" },
  { id: "name", header: "รายการ" },
  { id: "facility", header: "หน่วยงาน" },
  { id: "location", header: "กลุ่มงาน / ที่ตั้ง" },
  { id: "status", header: "สถานะ" },
];

/** Which assets still on the register are not in any inspection round of the fiscal year. */
export default async function InspectionCoveragePage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!(await hasPermission(user.role, "inspection.view"))) redirect("/dashboard");
  const scopeIds = getAssetFacilityScopeIds(user);
  if (scopeIds === null) redirect("/profile");

  const params = await searchParams;
  const currentYear = fiscalYearOf(todayBangkok());
  const yearOptions = Array.from({ length: 5 }, (_, index) => currentYear - index);
  const fyParam = Number(read(params, "fy"));
  const fiscalYear = yearOptions.includes(fyParam) ? fyParam : currentYear;

  const facilities = await listFacilities(scopeIds ? { facilityIds: scopeIds } : undefined);
  const districts = [...new Set(facilities.map((f) => f.district_name).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "th"));
  const district = districts.includes(read(params, "district")) ? read(params, "district") : "";
  const facilityParam = Number(read(params, "facility"));
  const selected = facilities.filter((f) => (facilityParam ? f.id === facilityParam : !district || f.district_name === district));
  const facilityId = facilityParam && selected.length ? facilityParam : 0;
  const facilityIds = !scopeIds && !facilityId && !district ? null : selected.map((f) => f.id);

  const [progress, uncovered] = await Promise.all([
    getInspectionProgress(fiscalYear, selected.map((f) => ({ id: f.id, name: f.name, district: f.district_name ?? "" })), facilityIds),
    listUncoveredAssets(fiscalYear, facilityIds),
  ]);
  const hrefFor = (id?: number) => {
    const query = new URLSearchParams({ fy: String(fiscalYear) });
    if (id) query.set("facility", String(id));
    else if (district) query.set("district", district);
    return `/inspection/coverage?${query}`;
  };
  const canCreate = user.role !== "viewer" && (await hasPermission(user.role, "inspection.create"));
  const uncoveredRows: DataTableRow[] = uncovered.rows.map((row) => {
    const workGroup = row.workGroupName || "ไม่ระบุกลุ่มงาน";
    const location = [workGroup, row.locationDetail].filter(Boolean).join(" · ");
    const statusLabel = assetStatusLabel(row.currentStatus);
    const statusBadge = <StatusBadge tone={assetStatusTone(row.currentStatus)}>{statusLabel}</StatusBadge>;
    const nameLink = <Link href={`/assets/${row.id}`} className="font-medium text-[var(--primary-text)] hover:underline">{row.assetName}</Link>;
    return {
      id: row.id,
      search: `${row.assetNumber} ${row.assetName} ${row.facilityName} ${location}`,
      filter: { facility: row.facilityName, workGroup, status: statusLabel },
      sort: { number: row.assetNumber, name: row.assetName, facility: row.facilityName, location, status: statusLabel },
      csv: [row.assetNumber, row.assetName, row.facilityName, location, statusLabel],
      cells: {
        number: row.assetNumber,
        name: nameLink,
        facility: row.facilityName,
        location: <span className="text-[var(--muted)]">{location}</span>,
        status: statusBadge,
      },
      card: (
        <div className="min-w-0">
          {nameLink}
          <p className="mt-0.5 font-mono text-xs text-[var(--muted)]">{row.assetNumber}</p>
          <p className="mt-0.5 text-xs text-[var(--muted)]">{row.facilityName} · {location}</p>
          <div className="mt-1.5">{statusBadge}</div>
        </div>
      ),
    };
  });
  const scopeLabel = facilityId ? selected[0]?.name : district ? `อำเภอ${district}` : "ทุกหน่วยงานในขอบเขตของคุณ";

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5">
      <header className="relative isolate flex flex-wrap items-end justify-between gap-3 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-5 py-5 sm:px-6">
        <PhotoBackdrop image="it-storage" fade="left" />
        <div>
          <Link href="/inspection" className="inline-flex items-center gap-1 text-sm text-[var(--primary-text)] hover:underline"><AppIcon name="arrow-left" className="h-4 w-4" /> ตรวจนับทรัพย์สิน</Link>
          <h1 data-staff-tour="coverage" className="mt-1 flex items-center gap-2 text-2xl font-bold"><AppIcon name="clipboard-check" className="h-6 w-6 text-[var(--primary)]" /> ความครอบคลุมการตรวจนับ ปีงบประมาณ {fiscalYear}</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">{scopeLabel} · ครุภัณฑ์ที่ยังอยู่ในทะเบียน (ไม่รวมที่จำหน่าย/สูญหายแล้ว)</p>
        </div>
        {canCreate && <Link href="/inspection?view=new" className="primary-action"><AppIcon name="plus" className="h-4 w-4" /> เปิดรอบตรวจนับ</Link>}
      </header>

      <form method="GET" data-staff-tour="coverage-filter" className="grid gap-3 rounded-2xl border border-[var(--line)] bg-white p-4 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label className="text-xs">
          <span className="mb-1 block text-xs text-[var(--muted)]">ปีงบประมาณ</span>
          <select name="fy" defaultValue={String(fiscalYear)} className="filter-control w-full">
            {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
        <label className="text-xs">
          <span className="mb-1 block text-xs text-[var(--muted)]">อำเภอ</span>
          <select name="district" defaultValue={district} className="filter-control w-full">
            <option value="">ทุกอำเภอ</option>
            {districts.map((name) => <option key={name} value={name ?? ""}>{name}</option>)}
          </select>
        </label>
        <div className="text-xs">
          <label htmlFor="coverage-facility" className="mb-1 block text-xs text-[var(--muted)]">หน่วยงาน</label>
          <FacilitySelect
            id="coverage-facility"
            name="facility"
            emptyLabel="ทุกหน่วยงาน"
            defaultValue={facilityId ? String(facilityId) : ""}
            facilities={facilities.map((f) => ({ id: f.id, name: f.name, typecode: f.typecode, districtName: f.district_name }))}
          />
        </div>
        <button type="submit" className="primary-action action-sm self-end"><AppIcon name="search" className="h-4 w-4" /> แสดง</button>
      </form>

      <section aria-labelledby="progress-heading" className="rounded-2xl border border-[var(--line)] bg-white p-5">
        <h2 id="progress-heading" className="mb-4 text-base font-semibold">ความคืบหน้ารายหน่วยงาน</h2>
        <InspectionProgressPanel progress={progress} coverageHref={hrefFor} limit={200} />
      </section>

      <section aria-labelledby="uncovered-heading" className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
        <div className="border-b border-[var(--line)] px-5 py-4">
          <h2 id="uncovered-heading" className="text-base font-semibold">ครุภัณฑ์ที่ยังไม่อยู่ในรอบตรวจนับใดของปีนี้ ({uncovered.total.toLocaleString("th-TH")} รายการ)</h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">เปิดรอบตรวจนับตามกลุ่มงานเพื่อให้ครอบคลุมรายการเหล่านี้{uncovered.total > uncovered.rows.length ? ` · แสดง ${uncovered.rows.length.toLocaleString("th-TH")} รายการแรก` : ""}</p>
        </div>
        {uncovered.rows.length === 0 ? (
          <div className="relative isolate overflow-hidden px-5 py-10">
            <PhotoBackdrop image="office-desk" fade="bottom" />
            {progress.totals.assets === 0 ? (
              <EmptyHint
                icon="package"
                title="ยังไม่มีครุภัณฑ์ในขอบเขตที่เลือก"
                description="ลองเลือกปีงบประมาณ อำเภอ หรือหน่วยงานอื่นด้านบน หรือเพิ่มครุภัณฑ์ในทะเบียนก่อนเปิดรอบตรวจนับ"
                actions={[{ href: "/assets", label: "ไปที่รายการทรัพย์สิน", icon: "package" }]}
              />
            ) : (
              <EmptyHint
                icon="check"
                title={`ครุภัณฑ์ทุกรายการอยู่ในรอบตรวจนับของปีงบประมาณ ${fiscalYear} แล้ว`}
                description="อยู่ในรอบไม่ได้แปลว่าตรวจเสร็จ ดูความคืบหน้าแต่ละหน่วยงานด้านบน แล้วเปิดรอบเพื่อบันทึกผลที่ยังค้าง"
                actions={[{ href: "/inspection", label: "ไปที่รอบตรวจนับ", icon: "clipboard-check" }]}
              />
            )}
          </div>
        ) : (
          <DataTable
            caption="ครุภัณฑ์ที่ยังไม่อยู่ในรอบตรวจนับ"
            bare
            columns={UNCOVERED_COLUMNS}
            rows={uncoveredRows}
            numbered
            searchPlaceholder="ค้นหาเลขครุภัณฑ์ รายการ หน่วยงาน หรือกลุ่มงาน"
            filters={[
              { id: "facility", label: "หน่วยงาน", searchable: true },
              { id: "workGroup", label: "กลุ่มงาน", searchable: true },
              { id: "status", label: "สถานะ" },
            ]}
            csvName={`ครุภัณฑ์ยังไม่ตรวจนับ-ปีงบ${fiscalYear}`}
            csvHeaders={["เลขครุภัณฑ์", "รายการ", "หน่วยงาน", "กลุ่มงาน / ที่ตั้ง", "สถานะ"]}
          />
        )}
      </section>
    </div>
  );
}
