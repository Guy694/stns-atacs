import Link from "next/link";
import { redirect } from "next/navigation";

import { AppIcon } from "@/app/_components/ui/icon";
import { ScrollToHash } from "@/app/_components/scroll-to-hash";
import { ImportRequiredRules } from "@/app/(main)/assets/_components/import-required-rules";
import { getCurrentUser } from "@/lib/auth";
import { withBasePath } from "@/lib/base-path";
import { listAssetSubtypes } from "@/lib/asset-extensions";
import { ADD_METHODS, ASSET_ADD_GUIDE, CSV_STEPS, FORM_STEPS, IMPORT_ERRORS, type GuideStep } from "@/lib/help/asset-add-guide";
import { hasPermission } from "@/lib/role-permissions";

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-slate-800">{children}</code>;
}

function StepList({ steps }: { steps: readonly GuideStep[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((step, index) => (
        <li key={step.title} className="flex gap-3 rounded-xl border border-black/10 bg-white p-4">
          <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-semibold text-white">{index + 1}</span>
          <div className="min-w-0">
            <h3 className="font-semibold">{step.title}</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-6 text-[var(--muted)]">
              {step.details.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  );
}

const SECTIONS = [
  ["methods", "เลือกวิธี"],
  ["form", "กรอกแบบฟอร์ม"],
  ["types", "แยกตามประเภท"],
  ["csv", "นำเข้า CSV"],
  ["errors", "ข้อผิดพลาดที่พบบ่อย"],
] as const;

export default async function AssetAddGuidePage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!(await hasPermission(user.role, "assets.view"))) redirect("/dashboard");
  const [{ type }, subtypes] = await Promise.all([searchParams, listAssetSubtypes()]);
  const openType = ASSET_ADD_GUIDE.some((item) => item.value === type) ? type : undefined;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 pb-10">
      <ScrollToHash />
      <nav className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]" aria-label="เส้นทางนำทาง">
        <Link href="/assets" className="hover:text-[var(--foreground)]">รายการทรัพย์สิน</Link>
        <AppIcon name="chevron-right" size={14} />
        <span className="text-[var(--foreground)]">คู่มือเพิ่มครุภัณฑ์</span>
      </nav>

      <header className="dashboard-hero overflow-hidden rounded-[18px] px-6 py-8 text-white sm:px-8">
        <h1 data-staff-tour="add-guide" className="text-3xl font-semibold tracking-tight sm:text-4xl">คู่มือเพิ่มครุภัณฑ์</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-sky-50 sm:text-base">
          ขั้นตอนเพิ่มทรัพย์สินทั้ง 20 ประเภท ทั้งกรอกแบบฟอร์มทีละรายการและนำเข้าไฟล์ CSV / Excel ครั้งละหลายรายการ พร้อมตัวอย่างที่นำเข้าได้จริงของแต่ละประเภท
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href={withBasePath("/api/export/assets/?template=xlsx")} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#15548f] transition hover:bg-sky-50"><AppIcon name="download" size={16} /> ไฟล์ Excel ต้นแบบ</a>
          <Link href="/assets/import-guide" className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"><AppIcon name="file-text" size={16} /> คำอธิบายคอลัมน์ CSV ทั้งหมด</Link>
          <Link href="/assets" className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"><AppIcon name="arrow-left" size={16} /> กลับไปรายการทรัพย์สิน</Link>
        </div>
      </header>

      <nav aria-label="ไปยังหัวข้อ" className="flex flex-wrap gap-2">
        {SECTIONS.map(([id, label], index) => (
          <a key={id} href={`#${id}`} className="rounded-full border border-black/10 bg-white px-3 py-1.5 text-sm font-medium hover:bg-[var(--primary-soft)]">{index + 1}. {label}</a>
        ))}
      </nav>

      <section id="methods" className="scroll-mt-20 space-y-4">
        <h2 className="text-xl font-semibold">1. เลือกวิธีเพิ่มข้อมูล</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {ADD_METHODS.map((method) => (
            <article key={method.title} className="rounded-xl border border-black/10 bg-white p-5">
              <h3 className="text-lg font-semibold">{method.title}</h3>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                <dt className="font-medium">เหมาะกับ</dt><dd className="text-[var(--muted)]">{method.when}</dd>
                <dt className="font-medium">อยู่ที่</dt><dd className="text-[var(--muted)]">{method.where}</dd>
                <dt className="font-medium">ผู้ใช้ได้</dt><dd className="text-[var(--muted)]">{method.who}</dd>
              </dl>
            </article>
          ))}
        </div>
        <p className="text-sm text-[var(--muted)]">ไม่เห็นปุ่ม เพิ่มทรัพย์สิน หรือ นำเข้า CSV แปลว่าบัญชียังไม่มีสิทธิ์เพิ่มทรัพย์สินของหน่วยงานนั้น ให้ติดต่อผู้ดูแลระบบ</p>
      </section>

      <section id="form" className="scroll-mt-20 space-y-4">
        <h2 className="text-xl font-semibold">2. กรอกแบบฟอร์มทีละขั้น</h2>
        <StepList steps={FORM_STEPS} />
      </section>

      <section id="types" className="scroll-mt-20 space-y-4">
        <div>
          <h2 className="text-xl font-semibold">3. วิธีกรอกแยกตามประเภทครุภัณฑ์</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">กดชื่อประเภทเพื่อดูตัวอย่างสิ่งของ อายุการใช้งาน ช่องที่ต้องกรอกเพิ่ม และไฟล์ CSV ตัวอย่างของประเภทนั้น</p>
        </div>
        <div className="space-y-2">
          {ASSET_ADD_GUIDE.map((item) => {
            const itemSubtypes = subtypes.filter((subtype) => subtype.assetClass === item.value && subtype.isActive);
            const sample = Object.entries(item.csvSample).filter(([, value]) => value);
            return (
              <details key={item.value} id={`type-${item.value}`} open={openType === item.value} className="group scroll-mt-20 rounded-xl border border-black/10 bg-white">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-sm font-semibold">{item.categoryId}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{item.label}</span>
                    <span className="ml-2 text-xs text-[var(--muted)]">asset_class = {item.value}</span>
                    <span className="block truncate text-xs text-[var(--muted)]">เช่น {item.examples.join(" · ")}</span>
                  </span>
                  <AppIcon name="chevron-right" size={16} className="shrink-0 transition-transform group-open:rotate-90" />
                </summary>
                <div className="grid gap-5 border-t border-black/10 p-4 lg:grid-cols-2">
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold">ขั้นตอนเฉพาะประเภทนี้ (ทำต่อจากขั้นตอนฟอร์มหลัก)</h3>
                      <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-sm leading-6">
                        {item.formSteps.map((line) => <li key={line}>{line}</li>)}
                      </ol>
                      {item.caution && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{item.caution}</p>}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold">อายุการใช้งานและอัตราค่าเสื่อมตามตาราง</h3>
                      <ul className="mt-1.5 space-y-1 text-sm">
                        {item.lifeRates.map((rate) => (
                          <li key={rate.label} className="flex flex-wrap justify-between gap-2 border-b border-black/5 pb-1 last:border-0">
                            <span>{rate.label}</span>
                            <span className="tabular-nums text-[var(--muted)]">{rate.years === null ? "คณะกรรมการพิจารณา" : `${rate.years} ปี · ${rate.rate}% ต่อปี`}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold">ช่องข้อมูลเฉพาะ (ฟอร์ม / คอลัมน์ CSV)</h3>
                      <ul className="mt-1.5 space-y-1 text-sm">
                        {item.detailFields.map((field) => (
                          <li key={field.key}>{field.label} · <Code>{field.key}</Code>{field.type === "date" ? " (YYYY-MM-DD)" : field.type === "number" ? " (ตัวเลข)" : ""}</li>
                        ))}
                        {item.value === "IT" && <li>ประเภทคอมพิวเตอร์ใช้ส่วนข้อมูล IT แทน: <Code>asset_category</Code> <Code>device_type</Code> <Code>windows_license_status</Code> <Code>operating_system</Code> <Code>private_ip</Code></li>}
                      </ul>
                      {item.value !== "IT" && (
                        <p className="mt-1.5 text-sm text-[var(--muted)]">ประเภทย่อย (<Code>subtype_id</Code>): {itemSubtypes.length ? itemSubtypes.map((subtype) => `${subtype.id} = ${subtype.name}`).join(" · ") : "ยังไม่มี เว้นว่างได้"}</p>
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold">ตัวอย่างแถว CSV ที่นำเข้าได้</h3>
                      <a href={withBasePath(`/api/export/assets/?template=csv&class=${item.value}`)} className="secondary-action gap-1.5 text-sm"><AppIcon name="download" size={14} /> ไฟล์ตัวอย่าง {item.label}</a>
                    </div>
                    <div className="overflow-x-auto rounded-lg border border-black/10">
                      <table className="min-w-full text-left text-sm">
                        <thead className="bg-slate-50 text-xs text-[var(--muted)]"><tr><th className="px-3 py-2 font-semibold">คอลัมน์</th><th className="px-3 py-2 font-semibold">ค่าตัวอย่าง</th></tr></thead>
                        <tbody>
                          {sample.map(([column, value]) => (
                            <tr key={column} className="border-t border-black/5"><td className="px-3 py-1.5"><Code>{column}</Code></td><td className="px-3 py-1.5">{value}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-[var(--muted)]">ไฟล์ตัวอย่างมีหัวคอลัมน์ครบทุกคอลัมน์ เปลี่ยนค่าเป็นข้อมูลจริง แล้วเพิ่ม work_group_id หรือ work_group_name ถ้าหน่วยงานมีกลุ่มงาน</p>
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      </section>

      <section id="csv" className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-semibold">4. นำเข้า CSV / Excel ทีละขั้น</h2>
          <div className="flex flex-wrap gap-2">
            <a href={withBasePath("/api/export/assets/?template=xlsx")} className="secondary-action gap-1.5 text-sm"><AppIcon name="download" size={14} /> Excel ต้นแบบ</a>
            <a href={withBasePath("/api/export/assets/?template=csv")} className="secondary-action gap-1.5 text-sm"><AppIcon name="download" size={14} /> CSV ตัวอย่าง (คอมพิวเตอร์)</a>
          </div>
        </div>
        <ImportRequiredRules />
        <StepList steps={CSV_STEPS} />
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm leading-6 text-sky-950">
          <p className="font-semibold">การใช้คอลัมน์ id</p>
          <p>เว้นว่าง = เพิ่มรายการใหม่ · ใส่ id จากไฟล์ส่งออก = แก้ไขรายการเดิม · ห้ามคิด id เอง ระบบจะข้ามแถวที่หา id ไม่พบหรืออยู่คนละหน่วยบริการ</p>
        </div>
      </section>

      <section id="errors" className="scroll-mt-20 space-y-4">
        <h2 className="text-xl font-semibold">5. ข้อความแจ้งเตือนที่พบบ่อยและวิธีแก้</h2>
        <div className="overflow-x-auto rounded-xl border border-black/10 bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-[var(--muted)]"><tr><th className="px-4 py-2 font-semibold">ระบบแจ้งว่า</th><th className="px-4 py-2 font-semibold">วิธีแก้</th></tr></thead>
            <tbody>
              {IMPORT_ERRORS.map((entry) => (
                <tr key={entry.message} className="border-t border-black/5 align-top"><td className="px-4 py-2.5 font-medium">{entry.message}</td><td className="px-4 py-2.5 text-[var(--muted)]">{entry.fix}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-[var(--muted)]">ข้อความเดียวกันนี้แสดงทั้งตอนบันทึกฟอร์มและในรายการแถวที่ข้ามหลังนำเข้า CSV</p>
      </section>
    </div>
  );
}
