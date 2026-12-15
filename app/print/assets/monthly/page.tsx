import { redirect } from "next/navigation";

import { PrintToolbar } from "@/app/print/_components/print-toolbar";
import { getCurrentUser } from "@/lib/auth";
import { loadMonthlyReport } from "@/lib/monthly-asset-report-db";
import { shortThaiDate } from "@/lib/monthly-asset-report";
import { DETAIL_SHEET_NAME, detailHeaders, excludedNote, reportSubtitle, SIGNATURE_LINES, SUMMARY_HEADERS, SUMMARY_SHEET_NAME } from "@/lib/monthly-asset-report-sheet";
import { hasPermission } from "@/lib/role-permissions";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const baht = (value: number) => value.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * รายงานประจำเดือนของครุภัณฑ์ (A4 แนวนอน) — พิมพ์หรือบันทึกเป็น PDF
 * โครงสร้างเดียวกับไฟล์ Excel (lib/monthly-asset-report-sheet.ts): หน้าสรุปรวม + หน้ารายละเอียด พร้อมลงชื่อผู้จัดทำ
 *   /print/assets/monthly?month=2026-10&moneyType=NonInterface&facility=1
 */
export default async function MonthlyAssetReportPrintPage({ searchParams }: Props) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const query = new URLSearchParams(Object.entries(params).flatMap(([key, value]) => (value ? [[key, one(value)]] : [])));
  if (!user) redirect(`/login?next=${encodeURIComponent(`/print/assets/monthly?${query.toString()}`)}`);
  if (!(await hasPermission(user.role, "reports.view"))) redirect("/dashboard");

  const loaded = await loadMonthlyReport(user, { month: one(params.month), moneyType: one(params.moneyType), facility: one(params.facility) });
  if (!loaded.ok) redirect("/reports?view=monthly");
  const { report, scopeLabel } = loaded;
  const subtitle = reportSubtitle(report, { scopeLabel, generatedOn: loaded.today });
  const note = excludedNote(report);
  const headers = detailHeaders(report.period.monthLabel);
  const multiFacility = new Set(report.items.map((item) => item.facilityName)).size > 1;
  const items = multiFacility ? [...report.items].sort((a, b) => a.facilityName.localeCompare(b.facilityName, "th")) : report.items;
  const sum = (key: "total" | "broughtForward" | "monthDepreciation" | "carriedForward" | "netValue") =>
    Math.round(report.items.reduce((total, item) => total + item[key], 0) * 100) / 100;

  const pageCss = `
    @page { size: A4 landscape; margin: 10mm 8mm; }
    @media print {
      html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .mr thead { display: table-header-group; }
      .mr tr { break-inside: avoid; page-break-inside: avoid; }
      .mr-break { break-before: page; page-break-before: always; }
      .mr-paper { padding: 0 !important; max-width: none !important; box-shadow: none !important; }
    }
    .mr { color: #000; background: #fff; font-size: 9pt; line-height: 1.3; }
    .mr-head { text-align: center; }
    .mr-head h1 { margin: 0; font-size: 14pt; font-weight: 700; }
    .mr-head p { margin: 1.5mm 0 0; font-size: 10pt; }
    .mr table { width: 100%; border-collapse: collapse; margin-top: 3mm; }
    .mr th, .mr td { border: 0.3mm solid #333; padding: 1mm 1.4mm; vertical-align: top; }
    .mr thead th { background: #d9e1f2; text-align: center; vertical-align: middle; font-size: 8.5pt; }
    .mr .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .mr .mid { text-align: center; }
    .mr tr.total td { font-weight: 700; background: #f0f0f0; }
    .mr tr.group td { font-weight: 700; background: #f2f2f2; }
    .mr-sum th, .mr-sum td { padding: 0.5mm 1.4mm; font-size: 9pt; }
    .mr-detail { table-layout: fixed; }
    .mr-detail th, .mr-detail td { padding: 0.6mm 1mm; font-size: 7.6pt; }
    .mr-detail thead th { font-size: 7.4pt; }
    .mr .nowrap { white-space: nowrap; }
    .mr-note { margin-top: 2mm; font-size: 8pt; color: #333; }
    .mr-sign { margin-top: 6mm; margin-left: auto; width: 50%; text-align: center; font-size: 11pt; line-height: 2.2; break-inside: avoid; page-break-inside: avoid; }
    .mr-paper { margin: 0 auto; max-width: 281mm; background: #fff; padding: 8mm; }
    @media screen { .mr-paper { box-shadow: 0 6px 20px -12px rgba(0,0,0,.45); } .mr-break { margin-top: 12mm; border-top: 1px dashed #bbb; padding-top: 8mm; } }
  `;

  const signature = (
    <div className="mr-sign">
      {SIGNATURE_LINES.map((line) => <p key={line} style={{ margin: 0 }}>{line}</p>)}
    </div>
  );

  return (
    <main className="min-h-screen bg-stone-200 px-4 py-6 print:bg-white print:p-0">
      <style>{pageCss}</style>
      <div className="print:hidden">
        <PrintToolbar backHref={`/reports?view=monthly&${loaded.query}`} backLabel="กลับหน้ารายงาน" />
        <div className="mx-auto mb-4 max-w-[281mm] rounded-2xl bg-white p-4 text-sm shadow">
          <h1 className="text-base font-semibold">รายงานประจำเดือนของครุภัณฑ์ (A4 แนวนอน)</h1>
          <p className="mt-1 text-xs text-stone-600">{subtitle} · {report.items.length.toLocaleString("th-TH")} รายการ</p>
          <p className="mt-1 text-xs text-stone-600">ตอนพิมพ์: A4 แนวนอน · Scale 100% · ปิดหัวกระดาษและท้ายกระดาษ · เลือก “บันทึกเป็น PDF” เพื่อได้ไฟล์ PDF</p>
        </div>
      </div>

      {/* จอแคบ: เลื่อนกระดาษ A4 ในแนวนอนแทนการล้นหน้า */}
      <div className="overflow-x-auto print:overflow-visible">
      <div className="mr-paper">
        <section className="mr">
          <div className="mr-head">
            <h1>{SUMMARY_SHEET_NAME}</h1>
            <p>{subtitle}</p>
          </div>
          <table className="mr-sum">
            <thead><tr>{SUMMARY_HEADERS.map((label) => <th key={label}>{label}</th>)}</tr></thead>
            <tbody>
              {report.summary.map((row, index) => (
                <tr key={row.categoryId}>
                  <td className="mid">{index + 1}</td>
                  <td>{row.label}</td>
                  <td className="num">{baht(row.cost)}</td>
                  <td className="num">{baht(row.yearToDateDepreciation)}</td>
                  <td className="num">{baht(row.carriedForward)}</td>
                  <td className="num">{baht(row.netValue)}</td>
                </tr>
              ))}
              <tr className="total">
                <td></td>
                <td className="mid">จำนวนเงินรวม</td>
                <td className="num">{baht(report.totals.cost)}</td>
                <td className="num">{baht(report.totals.yearToDateDepreciation)}</td>
                <td className="num">{baht(report.totals.carriedForward)}</td>
                <td className="num">{baht(report.totals.netValue)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mr-note">ค่าเสื่อมราคาประจำปี = ค่าเสื่อมตั้งแต่ 1 ต.ค. ของปีงบประมาณถึงสิ้นเดือนที่รายงาน · คิดแบบเส้นตรงตามอัตราในตาราง รายวัน ราคาซาก 1 บาท</p>
          {note && <p className="mr-note">{note}</p>}
          {signature}
        </section>

        <section className="mr mr-break">
          <div className="mr-head">
            <h1>{DETAIL_SHEET_NAME}</h1>
            <p>{subtitle}</p>
          </div>
          <table className="mr-detail">
            <colgroup>
              {[7, 15, 27, 18, null, 9, 18, 18, 8, 17, 18, 16, 18, 16, 17].map((width, index) => <col key={index} style={width ? { width: `${width}mm` } : undefined} />)}
            </colgroup>
            <thead><tr>{headers.map((label) => <th key={label}>{label}</th>)}</tr></thead>
            <tbody>
              {items.length === 0 && <tr><td colSpan={headers.length} className="mid">ไม่มีรายการที่คิดค่าเสื่อมราคาตามตัวกรองนี้</td></tr>}
              {items.map((item, index) => {
                const groupRow = multiFacility && (index === 0 || items[index - 1].facilityName !== item.facilityName);
                return [
                  groupRow ? <tr key={`group-${item.id}`} className="group"><td colSpan={headers.length}>{item.facilityName}</td></tr> : null,
                  <tr key={item.id}>
                    <td className="mid">{index + 1}</td>
                    <td className="mid nowrap">{shortThaiDate(item.acquiredOn)}</td>
                    <td>{item.assetNumber || "-"}</td>
                    <td>{item.accountingCode || "-"}</td>
                    <td>{item.name}</td>
                    <td className="mid">{item.units}</td>
                    <td className="num">{baht(item.unitPrice)}</td>
                    <td className="num">{baht(item.total)}</td>
                    <td className="mid">{item.lifeYears}</td>
                    <td className="num">{baht(item.annualDepreciation)}</td>
                    <td className="num">{baht(item.broughtForward)}</td>
                    <td className="num">{baht(item.monthDepreciation)}</td>
                    <td className="num">{baht(item.carriedForward)}</td>
                    <td className="num">{baht(item.netValue)}</td>
                    <td className="mid nowrap">{item.moneyTypeLabel}</td>
                  </tr>,
                ];
              })}
              {items.length > 0 && (
                <tr className="total">
                  <td colSpan={5} className="mid">รวม {report.items.length.toLocaleString("th-TH")} รายการ</td>
                  <td className="mid">{report.items.length.toLocaleString("th-TH")}</td>
                  <td></td>
                  <td className="num">{baht(sum("total"))}</td>
                  <td></td>
                  <td></td>
                  <td className="num">{baht(sum("broughtForward"))}</td>
                  <td className="num">{baht(sum("monthDepreciation"))}</td>
                  <td className="num">{baht(sum("carriedForward"))}</td>
                  <td className="num">{baht(sum("netValue"))}</td>
                  <td></td>
                </tr>
              )}
            </tbody>
          </table>
          {note && <p className="mr-note">{note}</p>}
          {signature}
        </section>
      </div>
      </div>
    </main>
  );
}
