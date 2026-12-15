import { AppIcon } from "@/app/_components/ui/icon";
import { FacilitySelect } from "@/app/_components/ui/facility-select";
import { withBasePath } from "@/lib/base-path";
import { MONEY_TYPE_FILTERS, type MonthlyAssetReport } from "@/lib/monthly-asset-report";
import { excludedNote, SIGNATURE_LINES } from "@/lib/monthly-asset-report-sheet";

const baht = (value: number) => value.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Props = {
  report: MonthlyAssetReport;
  scopeLabel: string;
  monthValue: string;
  maxMonth: string;
  query: string;
  facilityId?: number;
  facilities: Array<{ id: number; name: string }>;
};

/** รายงานประจำเดือนของครุภัณฑ์: ตัวกรอง (เดือน / ประเภทการนำเข้าข้อมูลเงิน / หน่วยงาน) + ตัวอย่างสรุป + ปุ่ม Excel / PDF */
export function MonthlyReportView({ report, scopeLabel, monthValue, maxMonth, query, facilityId, facilities }: Props) {
  const note = excludedNote(report);
  const used = report.summary.filter((row) => row.count > 0);
  return (
    <div className="space-y-4">
      <form method="GET" className="glass-panel flex flex-wrap items-end gap-3 rounded-2xl p-4 text-xs">
        <input type="hidden" name="view" value="monthly" />
        <label className="grid gap-1">
          <span className="text-[var(--muted)]">ประจำเดือน</span>
          <input type="month" name="month" defaultValue={monthValue} max={maxMonth} min="2000-01" required className="filter-control" />
        </label>
        <label className="grid gap-1">
          <span className="text-[var(--muted)]">ประเภทการนำเข้าข้อมูลเงิน</span>
          <select name="moneyType" defaultValue={report.moneyType} className="filter-control">
            {MONEY_TYPE_FILTERS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        {facilities.length > 1 && (
          <div className="grid gap-1">
            <label htmlFor="monthly-facility" className="text-[var(--muted)]">หน่วยงาน</label>
            <FacilitySelect id="monthly-facility" name="facility" emptyLabel="ทุกหน่วยงาน" defaultValue={facilityId ? String(facilityId) : ""} facilities={facilities} className="w-full sm:w-72" />
          </div>
        )}
        <button className="primary-action action-sm"><AppIcon name="search" className="h-4 w-4" /> แสดง</button>
      </form>

      <div className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/6 px-5 py-3">
          <div>
            <p className="font-semibold">รายงานประจำเดือนของครุภัณฑ์ · {report.period.fullLabel}</p>
            <p className="text-xs text-[var(--muted)]">
              {scopeLabel} · ประเภทการนำเข้าข้อมูลเงิน: {MONEY_TYPE_FILTERS.find((o) => o.value === report.moneyType)?.label} · {report.items.length.toLocaleString("th-TH")} รายการ · ปีงบประมาณ {report.period.fiscalYear}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={withBasePath(`/api/export/monthly-asset-report/?${query}`)} className="secondary-action gap-2">
              <AppIcon name="download" className="h-4 w-4" /> ดาวน์โหลด Excel
            </a>
            <a href={withBasePath(`/print/assets/monthly/?${query}`)} target="_blank" rel="noopener" className="secondary-action gap-2">
              <AppIcon name="printer" className="h-4 w-4" /> พิมพ์ / PDF (A4)
            </a>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50/60 text-xs text-[var(--muted)]">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium">รายการ</th>
                <th className="px-4 py-2.5 text-right font-medium">จำนวน</th>
                <th className="px-4 py-2.5 text-right font-medium">มูลค่าตามบัญชี</th>
                <th className="px-4 py-2.5 text-right font-medium">ค่าเสื่อมราคาประจำปี</th>
                <th className="px-4 py-2.5 text-right font-medium">ค่าเสื่อมราคาสะสมยกไป</th>
                <th className="px-4 py-2.5 text-right font-medium">มูลค่าสุทธิ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {used.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-[var(--muted)]">ไม่มีรายการที่คิดค่าเสื่อมราคาตามตัวกรองนี้</td></tr>
              ) : used.map((row) => (
                <tr key={row.categoryId}>
                  <td className="px-4 py-2.5">{row.label}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{row.count.toLocaleString("th-TH")}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{baht(row.cost)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{baht(row.yearToDateDepreciation)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{baht(row.carriedForward)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{baht(row.netValue)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50/60 font-semibold">
              <tr>
                <td className="px-4 py-2.5">จำนวนเงินรวม</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{report.totals.count.toLocaleString("th-TH")}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{baht(report.totals.cost)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{baht(report.totals.yearToDateDepreciation)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{baht(report.totals.carriedForward)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{baht(report.totals.netValue)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      <p className="text-xs text-[var(--muted)]">
        ไฟล์ Excel และ PDF มี 2 ส่วนตามแบบรายงาน: <b>ทะเบียนทรัพย์สิน สรุปรวม</b> (ครบ 20 ประเภท) และ <b>ทะเบียนทรัพย์สิน หน่วยงาน พัสดุ</b> (รายชิ้น: ค่าเสื่อมสะสมยกมา · ประจำเดือน · ยกไป · มูลค่าสุทธิ)
        ท้ายรายงานมีช่อง “{SIGNATURE_LINES[0]}” และ “{SIGNATURE_LINES[1]}” · ค่าเสื่อมราคาประจำปี = ตั้งแต่ 1 ต.ค. ถึงสิ้นเดือนที่เลือก
        {note && <> · {note}</>}
      </p>
    </div>
  );
}
