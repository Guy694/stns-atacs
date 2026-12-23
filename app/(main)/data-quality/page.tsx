import Link from "next/link";
import { redirect } from "next/navigation";

import { AppIcon } from "@/app/_components/ui/icon";
import { StatusBadge } from "@/app/_components/ui/status-badge";
import { ActionIconLink } from "@/app/_components/ui/action-icon-button";
import { FacilitySelect } from "@/app/_components/ui/facility-select";
import { PhotoBackdrop } from "@/app/_components/ui/photo-backdrop";
import { numberFormat, percent } from "@/app/_components/overview-format";
import { listFacilities } from "@/lib/assets";
import { assetStatusLabel } from "@/lib/asset-status";
import { getCurrentUser } from "@/lib/auth";
import { QUALITY_CHECKS, QUALITY_GRADE_LABELS, qualityCheck, type QualityGrade } from "@/lib/data-quality";
import { getDataQuality, listIncompleteAssets, listSerialDuplicates } from "@/lib/data-quality-db";
import { getAssetFacilityScopeIds } from "@/lib/facility-scope";
import { missingFillHref } from "@/lib/asset-bulk";
import { withBasePath } from "@/lib/base-path";
import { hasPermission } from "@/lib/role-permissions";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const read = (params: Record<string, string | string[] | undefined>, key: string) => {
  const value = params[key];
  return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
};

const GRADE_TONES: Record<QualityGrade, "success" | "warning" | "danger"> = { good: "success", fair: "warning", poor: "danger" };
const LIST_CAP = 2000;
const INCOMPLETE_COLUMNS: DataTableColumn[] = [
  { id: "number", header: "เลขครุภัณฑ์", className: "font-mono text-xs" },
  { id: "name", header: "รายการ" },
  { id: "facility", header: "หน่วยงาน" },
  { id: "workGroup", header: "กลุ่มงาน" },
  { id: "price", header: "มูลค่า (บาท)", align: "right", firstDesc: true },
];
const priceText = (price: number | null) => (price === null ? "-" : price.toLocaleString("th-TH", { minimumFractionDigits: 2 }));
const barColor = (rate: number) => (rate >= 0.9 ? "#0ca30c" : rate >= 0.7 ? "#fab219" : "#d03b3b");

/** How complete each facility's register is, with drill-down to the assets missing a given field. */
export default async function DataQualityPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!(await hasPermission(user.role, "assets.view"))) redirect("/dashboard");
  const scopeIds = getAssetFacilityScopeIds(user);
  if (scopeIds === null) redirect("/profile");

  const params = await searchParams;
  const facilities = await listFacilities(scopeIds ? { facilityIds: scopeIds } : undefined);
  const districts = [...new Set(facilities.map((f) => f.district_name).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "th"));
  const district = districts.includes(read(params, "district")) ? read(params, "district") : "";
  const facilityParam = Number(read(params, "facility"));
  const selected = facilities.filter((f) => (facilityParam ? f.id === facilityParam : !district || f.district_name === district));
  const facilityId = facilityParam && selected.length ? facilityParam : 0;
  const facilityIds = !scopeIds && !facilityId && !district ? null : selected.map((f) => f.id);
  const check = qualityCheck(read(params, "check"));

  const [quality, duplicates, incomplete] = await Promise.all([
    getDataQuality(selected.map((f) => ({ id: f.id, name: f.name, district: f.district_name ?? "" })), facilityIds),
    listSerialDuplicates(facilityIds),
    check ? listIncompleteAssets(check.key, facilityIds, LIST_CAP) : Promise.resolve(null),
  ]);
  const hrefFor = (patch: Record<string, string>) => {
    const query = new URLSearchParams();
    const values = { district, facility: facilityId ? String(facilityId) : "", check: check?.key ?? "", ...patch };
    for (const [key, value] of Object.entries(values)) if (value) query.set(key, value);
    return `/data-quality${query.size ? `?${query}` : ""}#${patch.check ? "incomplete" : "top"}`;
  };
  const scopeLabel = facilityId ? selected[0]?.name : district ? `อำเภอ${district}` : "ทุกหน่วยงานในขอบเขตของคุณ";
  const available = QUALITY_CHECKS.filter((c) => quality.availableKeys.includes(c.key));

  // ตารางรายการที่ขาดข้อมูล (ค้นหา/เรียง/แบ่งหน้าในตาราง)
  const incompleteRows: DataTableRow[] = (incomplete?.rows ?? []).map((row) => {
    const workGroup = row.workGroupName || "-";
    const nameLink = <Link href={`/assets/${row.id}`} className="font-medium text-[var(--primary-text)] hover:underline">{row.assetName}</Link>;
    return {
      id: row.id,
      search: `${row.assetNumber} ${row.assetName} ${row.facilityName} ${row.workGroupName}`,
      filter: { facility: row.facilityName, workGroup },
      sort: { number: row.assetNumber, name: row.assetName, facility: row.facilityName, workGroup: row.workGroupName || null, price: row.purchasePrice },
      csv: [row.assetNumber, row.assetName, row.facilityName, workGroup, row.purchasePrice],
      cells: {
        number: row.assetNumber,
        name: nameLink,
        facility: row.facilityName,
        workGroup: <span className="text-[var(--muted)]">{workGroup}</span>,
        price: priceText(row.purchasePrice),
      },
      card: (
        <div className="min-w-0">
          {nameLink}
          <p className="mt-0.5 font-mono text-xs text-[var(--muted)]">{row.assetNumber}</p>
          <p className="mt-0.5 text-xs text-[var(--muted)]">{row.facilityName} · {workGroup} · มูลค่า {priceText(row.purchasePrice)} บาท</p>
        </div>
      ),
    };
  });

  // ตารางคะแนนรายหน่วยงาน (ค่าเริ่มต้นเรียงจากคะแนนต่ำสุด ตามลำดับที่ได้จาก getDataQuality)
  const checkLabel = (c: (typeof available)[number]) => c.label.replace(/ \(.*\)$/, "");
  const facilityColumns: DataTableColumn[] = [
    { id: "facility", header: "หน่วยงาน", className: "font-medium" },
    { id: "assets", header: "รายการ", align: "right", firstDesc: true },
    { id: "score", header: "คะแนน", align: "right", firstDesc: true },
    ...available.map((c): DataTableColumn => ({ id: `check-${c.key}`, header: checkLabel(c), align: "right", firstDesc: true })),
  ];
  const facilityRows: DataTableRow[] = quality.facilities.map((row) => {
    const scoreBadge = <StatusBadge tone={GRADE_TONES[row.grade]}>{percent(row.score)}</StatusBadge>;
    const facilityLink = <Link href={hrefFor({ facility: String(row.facilityId), district: "" })} className="hover:underline">{row.facilityName}</Link>;
    const missingOf = (key: string) => row.checks[key]?.missing ?? 0;
    return {
      id: row.facilityId,
      search: `${row.facilityName} ${row.districtName ?? ""}`,
      filter: { district: row.districtName || "ไม่ระบุอำเภอ", grade: QUALITY_GRADE_LABELS[row.grade] },
      sort: {
        facility: row.facilityName,
        assets: row.assets,
        score: row.score,
        ...Object.fromEntries(available.map((c) => [`check-${c.key}`, missingOf(c.key)])),
      },
      csv: [row.facilityName, row.districtName ?? "", row.assets, percent(row.score), ...available.map((c) => missingOf(c.key))],
      cells: {
        facility: (
          <>
            {facilityLink}
            {row.districtName && <span className="block text-xs font-normal text-[var(--muted)]">อ.{row.districtName}</span>}
          </>
        ),
        assets: numberFormat.format(row.assets),
        score: scoreBadge,
        ...Object.fromEntries(available.map((c) => {
          const missing = missingOf(c.key);
          return [`check-${c.key}`, <span key={c.key} className={missing ? "text-[var(--state-danger-fg)]" : "text-[var(--muted)]"}>{numberFormat.format(missing)}</span>];
        })),
      },
      card: (
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold leading-snug">{facilityLink}</p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{row.districtName ? `อ.${row.districtName} · ` : ""}ครุภัณฑ์ {numberFormat.format(row.assets)} รายการ</p>
            </div>
            {scoreBadge}
          </div>
          {available.some((c) => missingOf(c.key) > 0) && (
            <p className="mt-1 text-xs text-[var(--muted)]">
              ขาด: {available.filter((c) => missingOf(c.key) > 0).map((c) => `${checkLabel(c)} ${numberFormat.format(missingOf(c.key))}`).join(" · ")}
            </p>
          )}
        </div>
      ),
    };
  });

  return (
    <div id="top" className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5">
      <header className="relative isolate overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-5 py-5 sm:px-6">
        <PhotoBackdrop image="office-desk" fade="left" />
        <h1 data-staff-tour="quality" className="flex items-center gap-2 text-2xl font-bold"><AppIcon name="check" className="h-6 w-6 text-[var(--primary)]" /> ความครบถ้วนของข้อมูลครุภัณฑ์</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">{scopeLabel} · นับเฉพาะครุภัณฑ์ที่ยังอยู่ในทะเบียน เลือกหัวข้อเพื่อดูรายการที่ต้องเติม</p>
      </header>

      {quality.missingMigrations && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">ฐานข้อมูลยังไม่มีบางคอลัมน์ ระบบจึงข้ามหัวข้อที่เกี่ยวข้อง (รัน database/add_asset_codes_and_inspection_committee.sql และ database/add_registry_completeness.sql เพื่อตรวจครบทุกหัวข้อ)</p>
      )}

      <form method="GET" className="grid gap-3 rounded-2xl border border-[var(--line)] bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        {check && <input type="hidden" name="check" value={check.key} />}
        <label className="text-xs">
          <span className="mb-1 block text-xs text-[var(--muted)]">อำเภอ</span>
          <select name="district" defaultValue={district} className="filter-control w-full">
            <option value="">ทุกอำเภอ</option>
            {districts.map((name) => <option key={name} value={name ?? ""}>{name}</option>)}
          </select>
        </label>
        <div className="text-xs">
          <label htmlFor="quality-facility" className="mb-1 block text-xs text-[var(--muted)]">หน่วยงาน</label>
          <FacilitySelect
            id="quality-facility"
            name="facility"
            emptyLabel="ทุกหน่วยงาน"
            defaultValue={facilityId ? String(facilityId) : ""}
            facilities={facilities.map((f) => ({ id: f.id, name: f.name, typecode: f.typecode, districtName: f.district_name }))}
          />
        </div>
        <button type="submit" className="primary-action action-sm self-end"><AppIcon name="search" className="h-4 w-4" /> แสดง</button>
      </form>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section aria-labelledby="score-heading" className="relative isolate overflow-hidden rounded-2xl border border-[var(--line)] bg-white p-5">
          <PhotoBackdrop image="it-storage" fade="bottom" />
          <h2 id="score-heading" className="text-sm font-medium text-[var(--muted)]">คะแนนความครบถ้วนรวม</h2>
          <p className="mt-2 text-5xl font-bold tabular-nums">{percent(quality.total.score)}</p>
          <p className="mt-2 text-sm"><StatusBadge tone={GRADE_TONES[quality.total.grade]}>{QUALITY_GRADE_LABELS[quality.total.grade]}</StatusBadge></p>
          <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
            ครุภัณฑ์ {numberFormat.format(quality.total.assets)} รายการ · ช่องข้อมูลที่ต้องมี {numberFormat.format(quality.total.applicable)} ช่อง · ยังว่าง {numberFormat.format(quality.total.missing)} ช่อง
            <br />เกณฑ์: 90% ขึ้นไป ครบถ้วนดี · 70–89% ควรเติมข้อมูล · ต่ำกว่า 70% ข้อมูลไม่ครบ
          </p>
        </section>

        <section aria-labelledby="checks-heading" className="rounded-2xl border border-[var(--line)] bg-white p-5">
          <h2 id="checks-heading" className="mb-1 text-base font-semibold">ความครบถ้วนรายหัวข้อ</h2>
          <p data-staff-tour="quality-fill" className="mb-3 flex items-start gap-2 rounded-lg bg-[var(--primary-soft)]/60 px-3 py-2 text-xs leading-5 text-[var(--foreground)]">
            <AppIcon name="download" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary-text)]" />
            <span>เติมข้อมูลหลายรายการ: กดไอคอน <b>ดาวน์โหลดไฟล์เติมข้อมูล</b> ท้ายหัวข้อ จะได้ไฟล์เฉพาะรายการที่ยังขาด กรอกใน Excel แล้วนำเข้ากลับที่ รายการทรัพย์สิน › นำเข้า CSV (ระบบตรวจก่อนนำเข้าทุกครั้ง)</span>
          </p>
          <ul className="space-y-2.5">
            {quality.checkTotals.map((item) => (
              <li key={item.key} className="flex items-start gap-1">
                <Link href={hrefFor({ check: item.key })} className={`block min-w-0 flex-1 rounded-lg px-2 py-1.5 transition hover:bg-[var(--primary-soft)] ${check?.key === item.key ? "bg-[var(--primary-soft)]" : ""}`}>
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium">{item.label}</span>
                    <span className="whitespace-nowrap tabular-nums text-xs text-[var(--muted)]">ขาด {numberFormat.format(item.missing)} · <b className="text-[var(--foreground)]">{percent(item.rate)}</b></span>
                  </span>
                  <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[#eef3f8]" aria-hidden>
                    <span className="block h-full rounded-full" style={{ width: `${item.rate * 100}%`, background: barColor(item.rate) }} />
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--muted)]">{item.hint}</span>
                </Link>
                {item.missing > 0 && (
                  <a
                    href={withBasePath(missingFillHref(item.key, { facilityId: facilityId || null, district: district || null }))}
                    title={`ดาวน์โหลดไฟล์เติมข้อมูล “${item.label}” (${numberFormat.format(item.missing)} รายการ)`}
                    aria-label={`ดาวน์โหลดไฟล์เติมข้อมูล ${item.label}`}
                    className="mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--primary-text)] transition hover:bg-[var(--primary-soft)]"
                  >
                    <AppIcon name="download" className="h-4 w-4" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {check && incomplete && (
        <section id="incomplete" aria-labelledby="incomplete-heading" className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[var(--line)] px-5 py-4">
            <div>
              <h2 id="incomplete-heading" className="text-base font-semibold">รายการที่ยังไม่มี “{check.label}” ({numberFormat.format(incomplete.total)} รายการ)</h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">เปิดรายการเพื่อแก้ไข หรือเติมหลายรายการพร้อมกันด้วยการนำเข้า CSV{incomplete.total > incomplete.rows.length ? ` · แสดง ${numberFormat.format(incomplete.rows.length)} รายการแรก` : ""}</p>
            </div>
            <div className="flex items-center gap-2">
              {incomplete.total > 0 && (
                <a href={withBasePath(missingFillHref(check.key, { facilityId: facilityId || null, district: district || null }))} className="primary-action gap-2">
                  <AppIcon name="download" className="h-4 w-4" /> ดาวน์โหลดไฟล์เติมข้อมูล (CSV)
                </a>
              )}
              <ActionIconLink href={hrefFor({ check: "" })} icon="close" label="ปิดรายการ" />
            </div>
          </div>
          {incomplete.rows.length === 0 ? (
            <div className="relative isolate overflow-hidden px-5 py-10 text-center text-sm text-[var(--muted)]">
            <PhotoBackdrop image="office-desk" fade="bottom" />
            <AppIcon name="check" className="mx-auto mb-2 h-8 w-8 text-[var(--primary)]" />
            <p>ไม่มีรายการที่ขาดข้อมูลนี้</p>
          </div>
          ) : (
            <DataTable
              caption={`รายการที่ยังไม่มี ${check.label}`}
              bare
              columns={INCOMPLETE_COLUMNS}
              rows={incompleteRows}
              numbered
              searchPlaceholder="ค้นหาเลขครุภัณฑ์ รายการ หน่วยงาน หรือกลุ่มงาน"
              filters={[
                { id: "facility", label: "หน่วยงาน", searchable: true },
                { id: "workGroup", label: "กลุ่มงาน", searchable: true },
              ]}
              csvName={`ขาดข้อมูล-${check.key}`}
              csvHeaders={["เลขครุภัณฑ์", "รายการ", "หน่วยงาน", "กลุ่มงาน", "มูลค่า (บาท)"]}
            />
          )}
        </section>
      )}

      <section aria-labelledby="facility-heading" className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
        <div className="border-b border-[var(--line)] px-5 py-4">
          <h2 id="facility-heading" className="text-base font-semibold">คะแนนรายหน่วยงาน</h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">เรียงจากคะแนนต่ำสุด กดหัวตารางเพื่อเปลี่ยนการเรียง · ตัวเลขในตารางคือจำนวนรายการที่ยังขาดข้อมูล</p>
        </div>
        {quality.facilities.length === 0 ? (
          <div className="relative isolate overflow-hidden px-5 py-10 text-center text-sm text-[var(--muted)]">
            <PhotoBackdrop image="it-storage" fade="bottom" />
            <AppIcon name="package" className="mx-auto mb-2 h-8 w-8 text-[var(--primary)]" />
            <p>ไม่มีครุภัณฑ์ในขอบเขตที่เลือก</p>
          </div>
        ) : (
          <DataTable
            caption="คะแนนความครบถ้วนรายหน่วยงาน"
            bare
            columns={facilityColumns}
            rows={facilityRows}
            numbered
            searchPlaceholder="ค้นหาหน่วยงานหรืออำเภอ"
            filters={[
              { id: "district", label: "อำเภอ" },
              { id: "grade", label: "ระดับคะแนน" },
            ]}
            csvName="คะแนนความครบถ้วนรายหน่วยงาน"
            csvHeaders={["หน่วยงาน", "อำเภอ", "รายการ", "คะแนน", ...available.map(checkLabel)]}
          />
        )}
      </section>

      <section aria-labelledby="serial-heading" className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
        <div className="border-b border-[var(--line)] px-5 py-4">
          <h2 id="serial-heading" className="text-base font-semibold">Serial Number ซ้ำ ({numberFormat.format(duplicates.length)} หมายเลข)</h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">มักเกิดจากโอนย้ายแล้วลงทะเบียนใหม่ หรือนำเข้าซ้ำ ตรวจสอบแล้วโอนย้าย/แก้ไขรายการที่ถูกต้อง และลบรายการที่ซ้ำ</p>
        </div>
        {duplicates.length === 0 ? (
          <div className="relative isolate overflow-hidden px-5 py-10 text-center text-sm text-[var(--muted)]">
            <PhotoBackdrop image="office-desk" fade="bottom" />
            <AppIcon name="check" className="mx-auto mb-2 h-8 w-8 text-[var(--primary)]" />
            <p>ไม่พบ Serial Number ซ้ำ</p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {duplicates.map((group) => (
              <li key={group.serial} className="px-5 py-3">
                <p className="text-sm"><span className="font-mono font-semibold">{group.serial}</span> <span className="text-xs text-[var(--muted)]">· {group.assets.length} รายการ{group.facilityCount > 1 ? ` ใน ${group.facilityCount} หน่วยงาน` : " ในหน่วยงานเดียวกัน"}</span></p>
                <ul className="mt-1 space-y-0.5 text-sm">
                  {group.assets.map((asset) => (
                    <li key={asset.id}>
                      <Link href={`/assets/${asset.id}`} className="text-[var(--primary-text)] hover:underline">{asset.assetNumber} {asset.assetName}</Link>
                      <span className="text-xs text-[var(--muted)]"> · {asset.facilityName} · {assetStatusLabel(asset.status)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
