import Link from "next/link";

import { ReportViewSelect } from "./report-view-select";
import { REPORT_OUTPUT_LABELS, REPORT_VIEW_GROUPS, reportInfo, reportViewHref, type ReportOutput, type ReportView } from "./report-views";

type Props = {
  view: ReportView;
  fiscalYear: number;
  currentFiscalYear: number;
};

const OUTPUT_TONE: Record<ReportOutput, string> = {
  xlsx: "border-emerald-200 bg-emerald-50 text-emerald-800",
  pdf: "border-rose-200 bg-rose-50 text-rose-800",
  csv: "border-sky-200 bg-sky-50 text-sky-800",
};

function OutputBadges({ outputs }: { outputs: readonly ReportOutput[] }) {
  if (outputs.length === 0) {
    return <span className="rounded-md border border-[var(--line)] bg-white px-1.5 py-0.5 text-[11px] text-[var(--muted)]">ดูบนหน้าจอ</span>;
  }
  return (
    <>
      {outputs.map((output) => (
        <span key={output} className={`rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${OUTPUT_TONE[output]}`}>
          {REPORT_OUTPUT_LABELS[output]}
        </span>
      ))}
    </>
  );
}

/**
 * เมนูเลือกรายงานแบบการ์ด: ทุกใบบอกชื่อเต็ม ใช้ทำอะไร ช่วงข้อมูล และไฟล์ที่ได้
 * มือถือใช้ select (ชื่อเต็ม) ทั้งสองแบบใช้ลิงก์ ?view= เดียวกัน และมีแถบ "กำลังดูรายงาน" บอกชื่อรายงานที่เลือก
 */
export function ReportNav({ view, fiscalYear, currentFiscalYear }: Props) {
  const current = reportInfo(view);
  return (
    <nav aria-label="เลือกรายงาน" className="space-y-4">
      <div data-staff-tour="report-menu" className="md:hidden">
        <ReportViewSelect view={view} fiscalYear={fiscalYear} currentFiscalYear={currentFiscalYear} />
      </div>

      <div data-report-menu data-staff-tour="report-menu" className="hidden gap-4 md:grid md:grid-cols-2 2xl:grid-cols-4">
        {REPORT_VIEW_GROUPS.map((group) => (
          <section key={group.label} aria-labelledby={`report-group-${group.views[0].key}`} className="flex flex-col gap-2">
            <div className="px-1">
              <h2 id={`report-group-${group.views[0].key}`} className="text-sm font-semibold text-[var(--foreground)]">
                {group.label}
              </h2>
              <p className="text-xs text-[var(--muted)]">{group.hint}</p>
            </div>
            <ul className="flex flex-1 flex-col gap-2">
              {group.views.map((v) => {
                const isActive = v.key === view;
                return (
                  <li key={v.key}>
                    <Link
                      href={reportViewHref(v.key, fiscalYear, currentFiscalYear)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex h-full flex-col gap-1 rounded-xl border p-3 transition ${
                        isActive
                          ? "border-[var(--primary)] bg-[var(--primary-soft)] shadow-sm ring-1 ring-[var(--primary)]"
                          : "border-[var(--line)] bg-white/80 hover:border-[var(--primary)] hover:bg-white"
                      }`}
                    >
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold leading-snug text-[var(--foreground)]">{v.title}</span>
                        {isActive ? (
                          <span className="shrink-0 rounded-full bg-[var(--primary)] px-2 py-0.5 text-[11px] font-semibold text-white">กำลังดู</span>
                        ) : null}
                      </span>
                      <span className="line-clamp-2 text-xs text-[var(--muted)]">{v.description}</span>
                      <span className="mt-auto flex flex-wrap items-center gap-1 pt-1">
                        <span className="text-[11px] text-[var(--muted)]">{v.period} ·</span>
                        <OutputBadges outputs={v.outputs} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {current ? (
        <div data-report-current className="rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-4 py-3 sm:px-5">
          <p className="text-xs font-medium text-[var(--muted)]">กำลังดูรายงาน</p>
          <p className="text-lg font-semibold text-[var(--foreground)]">{current.title}</p>
          <p className="mt-0.5 text-sm text-[var(--foreground)]">{current.description}</p>
          <p className="mt-1.5 flex flex-wrap items-center gap-1 text-xs text-[var(--muted)]">
            <span>ช่วงข้อมูล: {current.period} · ไฟล์ที่ได้:</span>
            <OutputBadges outputs={current.outputs} />
            {current.outputs.length ? <span>— ปุ่มดาวน์โหลดอยู่ในกล่องรายงานด้านล่าง</span> : null}
          </p>
        </div>
      ) : null}
    </nav>
  );
}
