"use client";

import { useId, useState } from "react";

import { FacilitySelect } from "@/app/_components/ui/facility-select";
import { AppIcon } from "@/app/_components/ui/icon";
import { withBasePath } from "@/lib/base-path";
import { ASSET_CREATE_CLASS_OPTIONS, ASSET_CLASS_OPTIONS, assetClassLabel } from "@/lib/asset-classes";
import type { AssetSubtype } from "@/lib/asset-details";
import type { ColumnSortOption } from "@/lib/table-sort";
import { WorkGroupSelect } from "@/app/_components/ui/work-group-select";

type Values = Record<string, string | number | undefined>;
type Props = {
  values: Values;
  resetHref: string;
  subtypes: AssetSubtype[];
  deviceTypes: { name: string; category?: string }[];
  facilities?: { id: number; facility_name: string; district_name?: string | null; typecode?: string | null }[];
  districts?: string[];
  workGroups?: { id: number; workGroupName: string; facilityId: number; facilityName?: string }[];
  paginate?: boolean;
  /** R1: the active column-header sort, offered in the sort select (plus a hidden dir) so filtering keeps it. */
  columnSort?: ColumnSortOption | null;
};
const control = "filter-control w-full";

/** Plain <form action>/<a href> are not prefixed by Next.js: add basePath and the trailing slash (trailingSlash: true). */
function browserHref(path: string) {
  const index = path.indexOf("?");
  const pathname = index === -1 ? path : path.slice(0, index);
  const query = index === -1 ? "" : path.slice(index);
  return withBasePath(`${pathname.endsWith("/") ? pathname : `${pathname}/`}${query}`);
}
const label = "filter-label";

// C4: แถวหลักแสดงตัวกรองที่ใช้บ่อย (คำค้น สถานะ ประเภท หน่วยงาน) ที่เหลืออยู่ใน "ตัวกรองเพิ่มเติม"
export function AssetFilters({ values, resetHref, subtypes, deviceTypes, facilities, districts, workGroups = [], paginate = false, columnSort = null }: Props) {
  const text = (key: string) => String(values[key] ?? "");
  const resetUrl = browserHref(resetHref);
  const [assetClass, setAssetClass] = useState(text("assetClass"));
  const [subtype, setSubtype] = useState(text("subtype"));
  const [deviceType, setDeviceType] = useState(text("deviceType"));
  const [group, setGroup] = useState(text("group"));
  const [district, setDistrict] = useState(text("district"));
  const [facility, setFacility] = useState(text("facility"));
  const [workGroup, setWorkGroup] = useState(text("workGroup"));
  const advancedKeys = ["district", "workGroup", "deviceType", "subtype", "maDays", "group", "sort"];
  const advancedCount = advancedKeys.filter(key => values[key]).length;
  const activeCount = ["search", "status", "assetClass", "facility", ...advancedKeys].filter(key => values[key]).length;
  const itFields = !assetClass || assetClass === "IT";
  const availableSubtypes = subtypes.filter(item => item.assetClass === assetClass && (item.isActive || String(item.id) === subtype));
  const availableFacilities = facilities?.filter(item => !district || item.district_name === district);
  // FacilitySelect sorts สสจ. → สสอ. → รพท. → รพช. → รพ.สต. itself and adds a search box.
  const facilityOptions = availableFacilities?.map(item => ({ id: item.id, name: item.facility_name, typecode: item.typecode, districtName: item.district_name }));
  const facilityInputId = `${useId()}-facility`;
  // M1: มือถือแสดงแค่ช่องค้นหา ตัวกรองอื่นอยู่หลังปุ่ม "ตัวกรอง (n)" (จอใหญ่แสดงเสมอ)
  const filterCount = activeCount - (values.search ? 1 : 0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileHidden = mobileOpen ? "" : "max-lg:hidden";
  const availableWorkGroups = workGroups.filter(item => !facility || String(item.facilityId) === facility);
  const mainGrid = facilities
    ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_auto]"
    : "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto]";

  return <form method="GET" action={resetUrl} className="min-w-0 space-y-2 rounded-xl border border-[var(--line)] bg-white p-3" aria-label="ค้นหาและกรองครุภัณฑ์">
    {columnSort && <input type="hidden" name="dir" value={columnSort.dir} />}
    <div className={`grid grid-cols-2 gap-2 lg:items-end ${mainGrid}`}>
      <label className={`${label} col-span-2 lg:col-span-1`}>คำค้นหา<input className={control} type="search" name="search" defaultValue={text("search")} placeholder="ชื่อ เลขทะเบียน หรือ Serial Number" /></label>
      <label className={`${label} ${mobileHidden}`}>สถานะ<select aria-label="สถานะ" className={control} name="status" defaultValue={text("status")}><option value="">ทุกสถานะ</option><option value="Active">พร้อมใช้งาน</option><option value="Broken">ชำรุด</option><option value="Inactive">ไม่ใช้งาน</option><option value="Disposed">จำหน่ายแล้ว</option><option value="Lost">สูญหาย</option></select></label>
      <label className={`${label} ${mobileHidden}`}>ประเภททรัพย์สิน<select aria-label="ประเภททรัพย์สิน" className={control} name="assetClass" value={assetClass} onChange={event => { setAssetClass(event.target.value); setSubtype(""); setDeviceType(""); setGroup(""); }}>
        <option value="">ทุกประเภท</option>
        <optgroup label="20 ประเภทตามเอกสาร">{ASSET_CREATE_CLASS_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.categoryId}. {option.label}</option>)}</optgroup>
        <optgroup label="กลุ่มเดิมที่ยังไม่ได้จำแนก">{ASSET_CLASS_OPTIONS.filter(option => !option.categoryId).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</optgroup>
      </select></label>
      {facilityOptions && <div className={`${label} col-span-2 lg:col-span-1 ${mobileHidden}`}>
        {/* A <div>, not a <label>: a wrapping label would re-open the list when an option is clicked. */}
        <label htmlFor={facilityInputId}>หน่วยงาน</label>
        <FacilitySelect id={facilityInputId} className="mt-1" name="facility" facilities={facilityOptions} value={facility} emptyLabel="ทุกหน่วยงาน" aria-label="หน่วยงาน" onChange={value => { setFacility(value); setWorkGroup(""); }} />
      </div>}
      <div className="col-span-2 flex items-center gap-2 lg:col-span-1">
        <button type="button" onClick={() => setMobileOpen(value => !value)} aria-expanded={mobileOpen} className="inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-[0.625rem] border border-[var(--line)] bg-white px-3 text-[0.8125rem] font-semibold text-[var(--primary-text)] lg:hidden">
          <AppIcon name="filter" size={16} aria-hidden="true" />ตัวกรอง{filterCount > 0 ? ` (${filterCount})` : ""}
        </button>
        <button type="submit" className="filter-button min-h-11 flex-1 whitespace-nowrap bg-[var(--accent-strong)] px-5 text-white hover:bg-[var(--primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] lg:min-h-9 lg:flex-none"><AppIcon name="search" size={16} aria-hidden="true" />ค้นหา</button>
        {activeCount > 0 && <a href={resetUrl} className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap px-2 text-xs text-[var(--primary-text)] underline underline-offset-4 lg:min-h-9"><AppIcon name="undo" size={14} aria-hidden="true" />ล้างตัวกรอง ({activeCount})</a>}
      </div>
    </div>
    <details className={`group/more ${mobileHidden}`} open={advancedCount > 0 || (paginate && Boolean(values.perPage))}>
      <summary className="inline-flex min-h-9 w-fit cursor-pointer list-none items-center gap-1.5 py-1 text-xs font-medium text-[var(--primary-text)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] [&::-webkit-details-marker]:hidden">
        <AppIcon name="filter" size={14} aria-hidden="true" />ตัวกรองเพิ่มเติม<span className="md:hidden">และการเรียงลำดับ</span>{advancedCount > 0 ? ` · ใช้อยู่ ${advancedCount} เงื่อนไข` : ""}
        <AppIcon name="chevron-down" size={14} aria-hidden="true" className="transition-transform duration-200 group-open/more:rotate-180" />
      </summary>
      <div className="mt-2 grid gap-2 border-t border-[var(--line)] pt-3 sm:grid-cols-2 lg:grid-cols-4">
        {itFields ? <label className={label}>ประเภทอุปกรณ์ IT<select aria-label="ประเภทอุปกรณ์ IT" className={control} name="deviceType" value={deviceType} onChange={event => setDeviceType(event.target.value)}>
          <option value="">ทุกประเภทอุปกรณ์ IT</option>{deviceTypes.filter(item => (!group || !item.category || item.category === group) && (assetClass !== "IT" || !item.category || item.category === "Hardware")).map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
        </select></label> : <label className={label}>ประเภทย่อย<select aria-label="ประเภทย่อย" className={control} name="subtype" value={subtype} onChange={event => setSubtype(event.target.value)}><option value="">ทุกประเภทย่อย</option>{availableSubtypes.map(item => <option key={item.id} value={item.id}>{item.name}{item.isActive ? "" : " (ปิดใช้งาน)"}</option>)}</select></label>}
        {districts && <label className={label}>อำเภอ<select aria-label="อำเภอ" className={control} name="district" value={district} onChange={event => {setDistrict(event.target.value); setFacility(""); setWorkGroup("");}}><option value="">ทุกอำเภอ</option>{districts.map(item => <option key={item}>{item}</option>)}</select></label>}
        {workGroups.length > 0 && <label className={label}>กลุ่มงาน<WorkGroupSelect aria-label="กลุ่มงาน" className="mt-1" name="workGroup" value={workGroup} onChange={setWorkGroup} emptyLabel="ทุกกลุ่มงาน" workGroups={availableWorkGroups.map(item => ({ id: item.id, workGroupName: item.workGroupName, detail: !facility && facilities ? item.facilityName : null }))} /></label>}
        {!assetClass && <label className={label}>ลักษณะ IT<select aria-label="ลักษณะ IT" className={control} name="group" value={group} onChange={event => {setGroup(event.target.value); setDeviceType("");}}><option value="">ทั้งฮาร์ดแวร์และซอฟต์แวร์เดิม</option><option value="Hardware">ฮาร์ดแวร์</option><option value="Software">ซอฟต์แวร์ (ข้อมูล IT เดิม)</option></select></label>}
        <label className={label}>สัญญาบำรุงรักษา (MA)<select aria-label="สัญญาบำรุงรักษา (MA)" className={control} name="maDays" defaultValue={text("maDays")}><option value="">ทุกช่วงเวลา</option>{[30,60,90].map(days => <option key={days} value={days}>ใกล้หมดภายใน {days} วัน</option>)}</select></label>
        <label className={label}>เรียงลำดับ<select aria-label="เรียงลำดับ" className={control} name="sort" defaultValue={columnSort?.value ?? text("sort")}><option value="">ค่าเริ่มต้น</option>{columnSort && <option value={columnSort.value}>{columnSort.label}</option>}<option value="updated_desc">อัปเดตล่าสุดก่อน</option><option value="updated_asc">อัปเดตเก่าสุดก่อน</option><option value="name_asc">ชื่อ ก–ฮ / A–Z</option><option value="name_desc">ชื่อย้อนลำดับ</option><option value="ma_soon">MA ใกล้หมดก่อน</option></select></label>
        {paginate && <label className={label}>จำนวนต่อหน้า<select aria-label="จำนวนต่อหน้า" className={control} name="perPage" defaultValue={text("perPage") || "25"}>{[10,25,50,100].map(count => <option key={count} value={count}>{count} รายการ</option>)}</select></label>}
      </div>
    </details>
    {activeCount > 0 && <p className="text-xs leading-5 text-[var(--muted)]">กำลังแสดง: {text("assetClass") ? assetClassLabel(text("assetClass"), "full") : "ทุกประเภท"}{text("search") ? ` · คำค้น “${text("search")}”` : ""} · {activeCount} เงื่อนไข</p>}
  </form>;
}
