import Link from "next/link";

import { AppIcon } from "@/app/_components/ui/icon";
import { PhotoBackdrop } from "@/app/_components/ui/photo-backdrop";
import { getDashboardData } from "@/lib/atacs";
import { getCurrentUser } from "@/lib/auth";
import { getFacilityById } from "@/lib/assets";
import { buildDashboardAccessScope } from "@/lib/dashboard-access";
import { CategoryBars, compactBaht, DistrictColumns, DistrictComparison, hrefWith as hrefFor, numberFormat, Panel, percent, baht, StatTile, StatusDonut } from "@/app/_components/asset-overview-charts";
import { buildDashboardSummary, readDashboardFilters } from "@/lib/dashboard-summary";
import { formatThaiDate, formatThaiDateTime } from "@/lib/date-format";
import { DashboardFilters } from "@/app/_components/dashboard-filters";
import { InspectionProgressPanel, WorkQueuePanel } from "@/app/_components/work-panels";
import { fiscalYearOf } from "@/lib/asset-valuation";
import { getInspectionProgress, getWorkQueue } from "@/lib/dashboard-work";
import { todayBangkok } from "@/lib/local-date";
import { hasPermission } from "@/lib/role-permissions";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DashboardPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) return null;
  const params = await searchParams;
  const { facilitySurveys, dataSource, connectionMessage } = await getDashboardData();
  const ownFacility = user.facilityId ? await getFacilityById(Number(user.facilityId)) : null;
  const scope = buildDashboardAccessScope(
    user,
    facilitySurveys,
    ownFacility ? { id: ownFacility.id, name: ownFacility.name, typecode: ownFacility.typecode, districtName: ownFacility.district_name } : null
  );
  const summary = buildDashboardSummary(scope.surveys, readDashboardFilters(params));
  const { filters } = summary;
  const facilityName = summary.facilityOptions.find((f) => String(f.id) === filters.facility)?.name;
  const scopeLabel = facilityName ?? (filters.district ? `อำเภอ${filters.district}` : scope.scopeFacilityName ?? "ทุกหน่วยงาน");
  const categoryLabel = summary.categoryOptions.find((c) => c.key === filters.category)?.label.replace(/^\d+\.\s*/, "");
  const cost = compactBaht(summary.totalCost);

  const assetLink = new URLSearchParams();
  if (filters.facility) assetLink.set("facility", filters.facility);
  else if (filters.district) assetLink.set("district", filters.district);
  const assetsHref = (status?: string) => {
    const query = new URLSearchParams(assetLink);
    if (status) query.set("status", status);
    return `/assets${query.size ? `?${query}` : ""}`;
  };
  // Inspection progress and the work queue follow the same facility scope as the KPIs above.
  const progressFacilities = summary.facilityOptions.filter((f) => !filters.facility || String(f.id) === filters.facility);
  const facilityIds = user.role === "admin" && !filters.district && !filters.facility ? null : progressFacilities.map((f) => f.id);
  const inspectionYear = filters.fy ? Number(filters.fy) : fiscalYearOf(todayBangkok());
  const currentFiscalYear = fiscalYearOf(todayBangkok());
  // Same rule as the inspection page's "start new round" button.
  const canCreateRound = async () =>
    user.role !== "viewer" && (await hasPermission(user.role, "inspection.view")) && (await hasPermission(user.role, "inspection.create"));
  const [progress, queue, mayCreateRound] = await Promise.all([
    getInspectionProgress(inspectionYear, progressFacilities, facilityIds),
    getWorkQueue(facilityIds),
    canCreateRound(),
  ]);
  // A new round always falls in the current fiscal year, so only offer it there.
  const newRoundHref = mayCreateRound && inspectionYear === currentFiscalYear ? "/inspection?view=new" : undefined;
  const coverageHref = (facilityId?: number) => {
    const query = new URLSearchParams({ fy: String(inspectionYear) });
    if (facilityId || filters.facility) query.set("facility", String(facilityId ?? filters.facility));
    else if (filters.district) query.set("district", filters.district);
    return `/inspection/coverage?${query}`;
  };

  // The summary has no facility type; take it from the surveys so the dropdown can group สสจ. → รพ.สต.
  const typeById = new Map(scope.surveys.map((survey) => [survey.facilityId, survey.facilityTypeCode]));
  const facilityFilterOptions = summary.facilityOptions.map((facility) => ({ ...facility, typecode: typeById.get(facility.id) || null }));

  const describe = [filters.fy && `ได้มาในปีงบประมาณ ${filters.fy}`, categoryLabel].filter(Boolean).join(" · ");

  // Mobile (< sm): title, KPI numbers, filter toggle, then shortcuts — via flex `order`. From sm up the
  // DOM order applies (title + shortcuts, filters, KPIs), i.e. the original desktop layout.
  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-3 sm:gap-5">
      {/* From sm up the heading sits on a hero card with a faint photo; on phones it stays plain text. */}
      <div className="contents sm:relative sm:isolate sm:flex sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:overflow-hidden sm:rounded-2xl sm:border sm:border-[var(--line)] sm:bg-white sm:p-5 lg:p-6">
        <span aria-hidden="true" className="hidden sm:block">
          <PhotoBackdrop image="it-storage" opacity="opacity-[0.13]" fade="left" />
        </span>
        <header className="min-w-0">
          <h1 data-staff-tour="overview" className="section-title text-2xl font-semibold sm:text-3xl">ภาพรวมครุภัณฑ์</h1>
          <p className="mt-1 text-sm text-[var(--muted)] sm:text-[var(--neutral-text)]">{scopeLabel}{describe ? ` · ${describe}` : ""} · ข้อมูล ณ {formatThaiDateTime(new Date())}</p>
        </header>
        <nav aria-label="ทางลัดภาพรวม" className="order-3 flex flex-wrap items-center gap-1 sm:order-none sm:justify-end">
          <Link href={`/data-quality${filters.facility ? `?facility=${filters.facility}` : filters.district ? `?district=${encodeURIComponent(filters.district)}` : ""}`} className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-[var(--primary-text)] underline-offset-4 hover:underline">
            <AppIcon name="check" className="h-4 w-4" /> ความครบถ้วนข้อมูล
          </Link>
          <Link href="/dashboard/it" className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-[var(--primary-text)] underline-offset-4 hover:underline">
            <AppIcon name="monitor" className="h-4 w-4" /> ภาพรวมคอมพิวเตอร์
          </Link>
          <Link href={`/reports?view=valuation${filters.fy ? `&fy=${filters.fy}` : ""}`} className="primary-action">
            <AppIcon name="file-text" className="h-4 w-4" /> รายงานมูลค่า
          </Link>
        </nav>
      </div>

      {dataSource === "fallback" && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{connectionMessage}</p>
      )}
      {scope.missingFacilityAssignment && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">บัญชีของคุณยังไม่ได้ระบุหน่วยงาน <Link href="/profile" className="font-semibold underline">ตั้งค่าหน่วยงาน</Link></p>
      )}

      <div className="order-2 sm:order-none">
        <DashboardFilters
          values={filters}
          fiscalYears={summary.fiscalYearOptions}
          districts={summary.districtOptions}
          facilities={facilityFilterOptions}
          categories={summary.categoryOptions}
          lockedFacility={Boolean(scope.lockedFacilityId)}
        />
      </div>

      <div data-staff-tour="overview-kpi" className="order-1 grid gap-3 sm:order-none sm:gap-4 md:grid-cols-3">
        <StatTile
          label="ครุภัณฑ์ทั้งหมด"
          value={numberFormat.format(summary.total)}
          unit="รายการ"
          href={assetsHref()}
          icon="package"
          detail={<>{numberFormat.format(summary.facilityCount)} หน่วยงาน · {numberFormat.format(summary.districtCount)} อำเภอ{summary.undated ? <><br />ไม่รวม {numberFormat.format(summary.undated)} รายการที่ไม่มีวันที่ได้มา</> : null}</>}
        />
        <StatTile
          label="พร้อมใช้งาน"
          value={numberFormat.format(summary.active)}
          unit="รายการ"
          href={assetsHref("Active")}
          icon="check"
          tone="success"
          progress={summary.activeRate}
          detail={<><span className="font-semibold text-[#006300]">{percent(summary.activeRate)}</span> ของครุภัณฑ์ตามตัวกรอง · ชำรุด {numberFormat.format(summary.statuses.find((s) => s.value === "Broken")?.count ?? 0)} รายการ</>}
        />
        <StatTile
          label="มูลค่ารวม (ราคาทุน)"
          value={cost.value}
          unit={cost.unit}
          icon="layers"
          tone="amber"
          detail={<>{baht(summary.totalCost)} บาท · มีราคา {numberFormat.format(summary.priced)} จาก {numberFormat.format(summary.total)} รายการ</>}
        />
      </div>

      <div className="order-4 grid gap-3 sm:order-none sm:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel id="inspection-progress" title={`ความคืบหน้าการตรวจนับประจำปีงบประมาณ ${inspectionYear}`}
          subtitle={`ครุภัณฑ์ที่ยังอยู่ในทะเบียน เทียบกับรอบตรวจนับที่เริ่มระหว่าง ${formatThaiDate(progress.range.start)} – ${formatThaiDate(progress.range.end)}`}
          action={<Link href="/inspection" className="text-xs font-medium text-[var(--primary-text)] underline">ไปที่ตรวจนับ</Link>}>
          <InspectionProgressPanel progress={progress} coverageHref={coverageHref} variant="summary" newRoundHref={newRoundHref} />
        </Panel>
        <Panel id="work-queue" title="งานรอดำเนินการ" subtitle="เรื่องที่ต้องติดตามในขอบเขตที่เลือก">
          <WorkQueuePanel queue={queue} />
        </Panel>
      </div>

      <div className="order-4 grid gap-3 sm:order-none sm:gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel id="category-share" title="สัดส่วนประเภทครุภัณฑ์" subtitle="จำนวนรายการตามประเภทในตารางอายุการใช้งาน · เลือกแถวเพื่อกรอง"
          action={filters.category ? <Link href={hrefFor("/dashboard", filters, { category: "" })} className="text-xs font-medium text-[var(--primary-text)] underline">ทุกประเภท</Link> : undefined}>
          <CategoryBars summary={summary} basePath="/dashboard" />
        </Panel>
        <Panel id="status-mix" title="สถานะการใช้งานครุภัณฑ์" subtitle="สัดส่วนตามสถานะปัจจุบัน">
          <StatusDonut summary={summary} />
          <div className="mt-4 grid gap-2 border-t border-[var(--line)] pt-3 text-sm sm:mt-5 sm:pt-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {[
              { href: assetsHref("Broken"), label: "รายการชำรุด / รอซ่อม", icon: "clipboard-check" as const },
              { href: "/repairs", label: "งานซ่อมที่ค้างอยู่", icon: "wrench" as const },
              { href: "/disposal", label: "คำขอจำหน่าย / สูญหาย", icon: "archive" as const },
              { href: assetsHref("Inactive"), label: "รายการไม่ใช้งาน", icon: "package" as const },
            ].map((item) => (
              <Link key={item.label} href={item.href} className="flex min-h-11 items-center gap-2 rounded-lg border border-[var(--line)] px-3 text-[var(--foreground)] transition-colors duration-200 hover:bg-[var(--primary-soft)]">
                <AppIcon name={item.icon} className="h-4 w-4 text-[var(--primary-text)]" /> {item.label} <AppIcon name="chevron-right" className="ml-auto h-4 w-4 text-[var(--muted)]" />
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      <div className="order-4 sm:order-none">
      <Panel id="district-count" title="จำนวนครุภัณฑ์ตามอำเภอ" subtitle={filters.district ? `ทุกอำเภอตามปีงบประมาณและประเภทที่เลือก · ไฮไลต์ อ.${filters.district}` : "เลือกแท่งเพื่อดูเฉพาะอำเภอนั้น"}
        action={filters.district ? <Link href={hrefFor("/dashboard", filters, { district: "", facility: "" })} className="text-xs font-medium text-[var(--primary-text)] underline">ทุกอำเภอ</Link> : undefined}>
        <DistrictColumns summary={summary} basePath="/dashboard" />
      </Panel>
      </div>

      <div className="order-4 sm:order-none">
      <Panel id="district-compare" title="เปรียบเทียบรายอำเภอ" subtitle="จำนวน สถานะการใช้งาน อัตราพร้อมใช้งาน และมูลค่ารวม (ทุกอำเภอตามปีงบประมาณและประเภทที่เลือก)">
        <DistrictComparison summary={summary} basePath="/dashboard" />
      </Panel>
      </div>
    </div>
  );
}
