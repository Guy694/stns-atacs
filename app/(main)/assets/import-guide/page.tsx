import { ASSET_DETAIL_FIELDS } from "@/lib/asset-details";
import { ACQUISITION_METHODS, FUNDING_SOURCES } from "@/lib/acquisition-options";
import { listAssetSubtypes } from "@/lib/asset-extensions";
import Link from "next/link";

import { AppIcon } from "@/app/_components/ui/icon";
import { redirect } from "next/navigation";

import { ASSET_CLASS_OPTIONS } from "@/lib/asset-classes";
import { IMPORT_COLUMNS, REQUIREMENT_LABELS, type ImportColumnRequirement } from "@/lib/asset-import-columns";
import { ASSET_STATUS_LABELS } from "@/lib/asset-status";
import { getCurrentUser } from "@/lib/auth";
import { listActiveDeviceTypes } from "@/lib/device-types";
import { listFacilityWorkGroups } from "@/lib/facility-work-groups";
import { canAccessAssetFacility } from "@/lib/permissions";
import { hasPermission } from "@/lib/role-permissions";
import { withBasePath } from "@/lib/base-path";
import { ImportRequiredRules } from "@/app/(main)/assets/_components/import-required-rules";

const REQUIREMENT_TONE: Record<ImportColumnRequirement, string> = {
  key: "bg-slate-100 text-slate-700",
  required: "bg-rose-100 text-rose-800",
  conditional: "bg-amber-100 text-amber-900",
  optional: "bg-slate-100 text-slate-600",
};

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.9em] font-semibold text-slate-800">{children}</code>;
}

export default async function AssetImportGuidePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const canViewAssets = await hasPermission(user.role, "assets.view");
  if (!canViewAssets) redirect("/dashboard");

  const subtypes = await listAssetSubtypes();
  const [allWorkGroups, deviceTypes] = await Promise.all([listFacilityWorkGroups(), listActiveDeviceTypes()]);
  const workGroups = allWorkGroups.filter((workGroup) => canAccessAssetFacility(user, workGroup.facilityId));
  const groupedWorkGroups = workGroups.reduce<Record<string, typeof workGroups>>((groups, workGroup) => {
    (groups[workGroup.facilityName] ??= []).push(workGroup);
    return groups;
  }, {});
  const deviceTypesByCategory = deviceTypes.reduce<Record<"Hardware" | "Software", typeof deviceTypes>>((groups, deviceType) => {
    groups[deviceType.category].push(deviceType);
    return groups;
  }, { Hardware: [], Software: [] });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 pb-10">
      <nav className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]" aria-label="เส้นทางนำทาง">
        <Link href="/assets" className="hover:text-[var(--foreground)]">รายการทรัพย์สิน</Link>
        <AppIcon name="chevron-right" size={14} />
        <span className="text-[var(--foreground)]">คู่มือนำเข้า CSV</span>
      </nav>

      <header className="dashboard-hero overflow-hidden rounded-[18px] px-6 py-8 text-white sm:px-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">คู่มือนำเข้าครุภัณฑ์ด้วย CSV</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-sky-50 sm:text-base">ใช้หน้านี้เพื่อเตรียมไฟล์ CSV สำหรับเพิ่มหรือแก้ไขครุภัณฑ์ ตรวจสอบการใช้ <Code>id</Code> และค้นหา <Code>work_group_id</Code> ของแต่ละหน่วยบริการก่อนนำเข้า</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href={withBasePath("/api/export/assets/?template=xlsx")} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#15548f] transition hover:bg-sky-50"><AppIcon name="download" size={16} /> ดาวน์โหลดไฟล์ Excel ต้นแบบ (มีคำอธิบายคอลัมน์)</a>
          <a href={withBasePath("/api/export/assets/?template=csv")} className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"><AppIcon name="download" size={16} /> ไฟล์ CSV ตัวอย่าง</a>
          <Link href="/assets" className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"><AppIcon name="arrow-left" size={16} /> กลับไปรายการทรัพย์สิน</Link>
        </div>
      </header>

      <ImportRequiredRules />

      {/* ตารางคำอธิบายคอลัมน์ — สร้างจาก lib/asset-import-columns.ts จึงตรงกับระบบเสมอ */}
      <section className="space-y-4 rounded-xl border border-black/10 bg-white p-5">
        <div>
          <h2 className="text-lg font-semibold">คำอธิบายคอลัมน์ทั้งหมด ({IMPORT_COLUMNS.length} คอลัมน์)</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            หัวคอลัมน์ในไฟล์ต้นแบบเป็นภาษาไทย (หัวที่มี * จำเป็นต้องกรอก) ใช้รหัสภาษาอังกฤษแทนได้ · ทุกครั้งที่นำเข้า ระบบตรวจข้อมูลซ้ำจากรหัสและข้อมูลจำเป็นที่ขาดก่อน · ห้ามแก้ชื่อหัวคอลัมน์ · ลำดับคอลัมน์ไม่มีผล ระบบอ่านจากชื่อหัวคอลัมน์ · คอลัมน์ที่ไม่ต้องการกรอกให้เว้นว่างไว้
            (ตอนแก้ไขข้อมูลเดิม ช่องที่เว้นว่างจะคงค่าเดิมไว้ ใส่ <Code>__CLEAR__</Code> เมื่อต้องการล้างค่า) ·
            วันที่ทุกช่องใช้ ค.ศ. รูปแบบ <Code>YYYY-MM-DD</Code>
          </p>
        </div>
        <div className="overflow-x-auto rounded-xl border border-black/10">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-700">
              <tr>
                <th className="px-3 py-2 font-semibold">หัวคอลัมน์ / รหัส</th>
                <th className="px-3 py-2 font-semibold">ความหมาย</th>
                <th className="px-3 py-2 font-semibold">ความจำเป็น</th>
                <th className="px-3 py-2 font-semibold">รูปแบบ / ค่าที่อนุญาต</th>
                <th className="px-3 py-2 font-semibold">ตัวอย่าง</th>
                <th className="px-3 py-2 font-semibold">หมายเหตุ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {IMPORT_COLUMNS.map((column) => (
                <tr key={column.column} className="align-top">
                  <td className="px-3 py-2"><span className="font-medium">{column.header}</span><span className="mt-0.5 block"><Code>{column.column}</Code></span></td>
                  <td className="px-3 py-2">{column.label}</td>
                  <td className="px-3 py-2">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${REQUIREMENT_TONE[column.requirement]}`}>
                      {REQUIREMENT_LABELS[column.requirement]}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs">
                    <span className="block">{column.format}</span>
                    {column.allowed && <span className="mt-0.5 block text-[var(--muted)]">{column.allowed}</span>}
                  </td>
                  <td className="px-3 py-2 text-xs">{column.example || "—"}</td>
                  <td className="px-3 py-2 text-xs text-[var(--muted)]">{column.note ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-black/10 bg-white p-5">
        <h2 className="text-lg font-semibold">ข้อมูลเฉพาะครุภัณฑ์นอกกลุ่ม IT</h2>
        <p className="text-sm">ระบุ asset_class และ subtype_id จากรายการด้านล่าง กรอกเฉพาะคอลัมน์ของกลุ่มนั้น วันที่ใช้ YYYY-MM-DD ตัวเลขไม่ต้องใส่หน่วย การแก้ไขที่เว้นช่องว่างจะเก็บค่าเดิม หากต้องการล้างประเภทย่อยหรือข้อมูลเฉพาะ ให้ใส่ __CLEAR__</p>
        <p className="text-sm">คอลัมน์ <Code>useful_life_years</Code> (ต่อท้ายไฟล์ ไม่บังคับ) ใช้ระบุอายุการใช้งานสำหรับคิดค่าเสื่อมเป็นจำนวนเต็ม 1–100 ปี เฉพาะกรณีต่างจากตารางอายุการใช้งาน เว้นว่างเพื่อใช้ตามประเภททรัพย์สิน คอลัมน์ <Code>asset_code_prefix</Code> คือรหัสหน่วยงานนำหน้า (เช่น สสจ.) และ <Code>asset_registration_no</Code> คือเลขครุภัณฑ์ ระบบแสดงรวมกันเป็น สสจ.7440-001-0006/120 ถ้าเลขเดิมมีรหัสนำหน้าอยู่แล้วจะไม่ซ้ำ <Code>asset_accounting_code</Code> คือรหัสสินทรัพย์ สถานะ <Code>Disposed</Code>/<Code>Lost</Code> นำเข้าไม่ได้ ต้องบันทึกผ่านคำขอจำหน่ายที่ได้รับอนุมัติ</p>
        <p className="text-sm">ข้อมูลการได้มา (ต่อท้ายไฟล์ ไม่บังคับ): <Code>funding_source</Code> แหล่งเงิน ใช้รหัส {FUNDING_SOURCES.map((o, i) => <span key={o.value}>{i ? ", " : ""}<Code>{o.value}</Code> {o.label}</span>)} · <Code>acquisition_method</Code> วิธีการได้มา ใช้รหัส {ACQUISITION_METHODS.map((o, i) => <span key={o.value}>{i ? ", " : ""}<Code>{o.value}</Code> {o.label}</span>)} (พิมพ์ชื่อภาษาไทยแทนรหัสก็ได้) · <Code>money_interface_type</Code> ประเภทการนำเข้าข้อมูลเงิน ใช้รหัส <Code>Interface</Code> หรือ <Code>NonInterface</Code> (จำเป็นทุกแถว แยกจากแหล่งเงิน) · <Code>vendor_name</Code> ผู้ขาย/ผู้รับจ้าง/ผู้บริจาค · <Code>warranty_end_date</Code> วันสิ้นสุดการรับประกัน (YYYY-MM-DD) · <Code>unit_name</Code> หน่วยนับ เช่น เครื่อง ตัว ชุด · ใส่ <Code>__CLEAR__</Code> เพื่อล้างค่าเดิม</p>
        {Object.entries(ASSET_DETAIL_FIELDS).map(([group, fields]) => <div key={group} className="space-y-1 text-sm">
          <h3 className="font-semibold">{ASSET_CLASS_OPTIONS.find(o => o.value === group)?.label} ({group})</h3>
          <p className="break-words">{fields.map(f => `${f.key}: ${f.label}`).join(" · ")}</p>
          <p>ประเภทย่อยที่เลือกได้: {subtypes.filter(s => s.assetClass === group && s.isActive).map(s => `${s.id} = ${s.name}`).join(" · ") || "ยังไม่มี"}</p>
        </div>)}
      </section>
      <section className="grid gap-4 lg:grid-cols-3" aria-label="ขั้นตอนนำเข้าแบบย่อ">
        {[
          ["1", "ดาวน์โหลดและกรอกไฟล์", "ใช้ไฟล์ตัวอย่างของระบบ และคงชื่อคอลัมน์แถวแรกไว้"],
          ["2", "เลือกหน่วยบริการ", "ดู Work Group และ work_group_id ของหน่วยบริการนั้นในหน้าต่างนำเข้า"],
          ["3", "อัปโหลดและตรวจผล", "ระบบสรุปจำนวนรายการที่เพิ่มใหม่ แก้ไข และข้าม พร้อมสาเหตุ"],
        ].map(([number, title, detail]) => (
          <div key={number} className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary-soft)] text-sm font-bold text-[var(--primary-text)]">{number}</span>
            <h2 className="mt-3 font-semibold text-[var(--foreground)]">{title}</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{detail}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-sky-200 bg-sky-50 p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-sky-950">การใช้คอลัมน์ <Code>id</Code></h2>
          <p className="mt-2 text-sm leading-6 text-sky-950">ค่า <Code>id</Code> ระบุว่าแถวนั้นจะเพิ่มข้อมูลใหม่ หรือแก้ไขข้อมูลเดิม จึงต้องใช้ค่าจากระบบเท่านั้น</p>
          <div className="mt-4 overflow-x-auto rounded-xl border border-sky-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-sky-100 text-sky-950"><tr><th className="px-4 py-3 font-semibold">กรณี</th><th className="px-4 py-3 font-semibold">ค่า id</th><th className="px-4 py-3 font-semibold">ผลลัพธ์</th></tr></thead>
              <tbody className="text-slate-700">
                <tr className="border-t border-sky-100"><td className="px-4 py-3">เพิ่มรายการใหม่</td><td className="px-4 py-3">เว้นว่าง</td><td className="px-4 py-3">ระบบสร้าง id ให้อัตโนมัติ</td></tr>
                <tr className="border-t border-sky-100"><td className="px-4 py-3">แก้ไขรายการเดิม</td><td className="px-4 py-3">ใช้ id จากไฟล์ Export</td><td className="px-4 py-3">ระบบแก้ไขรายการที่ตรงกัน</td></tr>
                <tr className="border-t border-sky-100"><td className="px-4 py-3">id ไม่พบ/อยู่คนละหน่วยบริการ</td><td className="px-4 py-3">ไม่ถูกต้อง</td><td className="px-4 py-3">ระบบข้ามแถวและแจ้งเหตุผล</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 rounded-xl border border-sky-200 bg-white/70 p-3 text-sm leading-6 text-sky-950"><strong>ข้อควรระวัง:</strong> ห้ามสร้างหรือคาดเดา id เอง หากจะแก้ไขข้อมูล ให้ Export CSV ล่าสุดจากระบบก่อนเสมอ</p>
        </article>

        <article className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-amber-950">การใช้คอลัมน์ <Code>work_group_id</Code></h2>
          <p className="mt-2 text-sm leading-6 text-amber-950">เมื่อเลือกหน่วยบริการในหน้าต่างนำเข้า ระบบจะแสดง id ของกลุ่มงานที่ใช้ได้เฉพาะหน่วยบริการนั้น ให้คัดลอกตัวเลขดังกล่าวใส่ในทุกแถวที่เกี่ยวข้อง</p>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-amber-950">
            <li className="rounded-xl border border-amber-200 bg-white/70 p-3"><strong>หน่วยบริการมีกลุ่มงาน:</strong> ระบุ <Code>work_group_id</Code> ตามตารางที่ระบบแสดง</li>
            <li className="rounded-xl border border-amber-200 bg-white/70 p-3"><strong>ไม่มีกลุ่มงานที่เปิดใช้งาน:</strong> เว้นคอลัมน์นี้ว่างได้</li>
            <li className="rounded-xl border border-amber-200 bg-white/70 p-3"><strong>ห้ามใช้ข้ามหน่วยบริการ:</strong> ระบบปฏิเสธ id ที่ไม่ใช่ของหน่วยบริการที่เลือก</li>
          </ul>
        </article>
      </section>

      <section className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--muted)]">กลุ่มงานที่ใช้งาน</p>
            <h2 className="mt-1 text-xl font-semibold text-[var(--foreground)]">ตาราง Work Group และ ID ตามหน่วยบริการ</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">รายการนี้แสดงเฉพาะกลุ่มงานที่เปิดใช้งานอยู่ หากต้องการกรอก CSV ให้ตรวจสอบอีกครั้งจากตารางใต้หน่วยบริการที่เลือกในหน้าต่างนำเข้า</p>
          </div>
          <span className="w-fit rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-600">{workGroups.length.toLocaleString("th-TH")} กลุ่มงาน</span>
        </div>

        {workGroups.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-black/15 bg-[var(--neutral-bg)] p-6 text-center text-sm text-[var(--muted)]">ยังไม่พบกลุ่มงานที่เปิดใช้งาน</div>
        ) : (
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {Object.entries(groupedWorkGroups).map(([facilityName, facilityWorkGroups]) => (
              <article key={facilityName} className="overflow-hidden rounded-xl border border-black/10">
                <h3 className="bg-stone-50 px-4 py-3 text-sm font-semibold text-[var(--foreground)]">{facilityName}</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="border-y border-stone-100 text-xs text-[var(--muted)]"><tr><th className="px-4 py-2 font-semibold">work_group_id</th><th className="px-4 py-2 font-semibold">ชื่อกลุ่มงาน</th></tr></thead>
                    <tbody>{facilityWorkGroups.map((workGroup) => <tr key={workGroup.id} className="border-b border-stone-100 last:border-0"><td className="px-4 py-2.5"><Code>{workGroup.id}</Code></td><td className="px-4 py-2.5 text-[var(--foreground)]">{workGroup.workGroupName}</td></tr>)}</tbody>
                  </table>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-black/10 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs font-semibold text-[var(--muted)]">ค่าที่ใช้ในไฟล์ CSV</p>
        <h2 className="mt-1 text-xl font-semibold text-[var(--foreground)]">ค่าที่ใช้กรอกในไฟล์ CSV</h2>
        <p className="mt-1 text-sm leading-6 text-[var(--muted)]">คัดลอกคำในคอลัมน์ <strong>ค่าที่กรอก</strong> ให้ตรงกับตาราง เพื่อให้ข้อมูลแสดงผลและค้นหาได้อย่างสม่ำเสมอ</p>

        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <article className="overflow-hidden rounded-xl border border-indigo-200">
            <div className="bg-indigo-50 px-4 py-3"><h3 className="font-semibold text-indigo-950">กลุ่มครุภัณฑ์ <Code>asset_class</Code></h3><p className="mt-1 text-xs text-indigo-900">เลือก 1 ค่าให้ตรงกับชนิดของครุภัณฑ์</p></div>
            <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-y border-indigo-100 text-xs text-[var(--muted)]"><tr><th className="px-4 py-2 font-semibold">ค่าที่กรอก</th><th className="px-4 py-2 font-semibold">ความหมาย</th></tr></thead><tbody>{ASSET_CLASS_OPTIONS.map((assetClass) => <tr key={assetClass.value} className="border-b border-indigo-50 last:border-0"><td className="px-4 py-2.5"><Code>{assetClass.value}</Code></td><td className="px-4 py-2.5 text-[var(--foreground)]">{assetClass.label}</td></tr>)}</tbody></table></div>
          </article>

          <article className="overflow-hidden rounded-xl border border-violet-200">
            <div className="bg-violet-50 px-4 py-3"><h3 className="font-semibold text-violet-950">ลักษณะทรัพย์สิน <Code>asset_category</Code></h3><p className="mt-1 text-xs text-violet-900">ต้องเลือกให้สอดคล้องกับประเภทอุปกรณ์</p></div>
            <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-y border-violet-100 text-xs text-[var(--muted)]"><tr><th className="px-4 py-2 font-semibold">ค่าที่กรอก</th><th className="px-4 py-2 font-semibold">ใช้กับ</th></tr></thead><tbody><tr className="border-b border-violet-50"><td className="px-4 py-2.5"><Code>Hardware</Code></td><td className="px-4 py-2.5 text-[var(--foreground)]">อุปกรณ์จับต้องได้ เช่น คอมพิวเตอร์ เครื่องพิมพ์ เครือข่าย</td></tr><tr><td className="px-4 py-2.5"><Code>Software</Code></td><td className="px-4 py-2.5 text-[var(--foreground)]">โปรแกรม ระบบงาน หรือสิทธิ์การใช้งาน</td></tr></tbody></table></div>
          </article>

          <article className="overflow-hidden rounded-xl border border-rose-200">
            <div className="bg-rose-50 px-4 py-3"><h3 className="font-semibold text-rose-950">สถานะ <Code>current_status</Code></h3><p className="mt-1 text-xs text-rose-900">ใช้ค่าในตารางนี้เพื่อสะท้อนสถานะปัจจุบัน</p></div>
            <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="border-y border-rose-100 text-xs text-[var(--muted)]"><tr><th className="px-4 py-2 font-semibold">ค่าที่กรอก</th><th className="px-4 py-2 font-semibold">ความหมาย</th></tr></thead><tbody>{Object.entries(ASSET_STATUS_LABELS).map(([value, label]) => <tr key={value} className="border-b border-rose-50 last:border-0"><td className="px-4 py-2.5"><Code>{value}</Code></td><td className="px-4 py-2.5 text-[var(--foreground)]">{label}</td></tr>)}</tbody></table></div>
          </article>

          <article className="overflow-hidden rounded-xl border border-sky-200">
            <div className="bg-sky-50 px-4 py-3"><h3 className="font-semibold text-sky-950">ประเภททรัพย์สิน / อุปกรณ์ <Code>device_type</Code></h3><p className="mt-1 text-xs text-sky-900">เลือกจากรายการที่ระบบเปิดใช้งานอยู่ในปัจจุบัน</p></div>
            <div className="space-y-4 p-4">
              {(["Hardware", "Software"] as const).map((category) => (
                <div key={category}>
                  <p className="text-xs font-bold text-sky-800">{category}</p>
                  {deviceTypesByCategory[category].length > 0 ? <div className="mt-2 flex flex-wrap gap-2">{deviceTypesByCategory[category].map((deviceType) => <span key={deviceType.id || deviceType.name} className="rounded-lg border border-sky-100 bg-white px-2.5 py-1 text-xs font-medium text-sky-950">{deviceType.name}</span>)}</div> : <p className="mt-2 text-sm text-[var(--muted)]">ยังไม่มีประเภทที่เปิดใช้งาน</p>}
                </div>
              ))}
            </div>
          </article>
        </div>

        <div className="mt-5 grid gap-3 text-sm leading-6 text-[var(--muted)] sm:grid-cols-2 lg:grid-cols-3">
          <p><Code>asset_name</Code> ต้องมีทุกแถว</p>
          <p>เฉพาะคอมพิวเตอร์กลุ่ม IT Hardware ต้องระบุ <Code>windows_license_status</Code> เป็น Genuine หรือ Pirated; การแก้ไขที่เว้นว่างจะรักษาค่าเดิม</p>
          <p>ทรัพย์สินกลุ่มอื่นไม่ต้องกรอก OS, IP หรือประเภทอุปกรณ์ IT และบันทึกข้อมูลทั่วไปได้ตามปกติ</p>
          <p>ไฟล์เก่าที่ไม่มี <Code>asset_class</Code>: เพิ่มใหม่เป็น IT; แก้ไขโดยรักษากลุ่มเดิม ช่องว่างในการแก้ไข CSV จะไม่ล้างข้อมูลเดิม</p>
          <p>วันที่ใช้รูปแบบ <Code>YYYY-MM-DD</Code></p>
          <p>ระบบตรวจสอบเลขทะเบียนและ Serial Number ที่ซ้ำภายในหน่วยบริการ</p>
          <p><Code>work_group_id</Code> ต้องเป็น id ของหน่วยบริการที่เลือก</p>
        </div>
      </section>
    </div>
  );
}
