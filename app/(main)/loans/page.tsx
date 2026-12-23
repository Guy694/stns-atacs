import Link from "next/link";
import { redirect } from "next/navigation";

import { AppIcon } from "@/app/_components/ui/icon";
import { EmptyHint } from "@/app/_components/ui/empty-hint";
import { StatusBadge } from "@/app/_components/ui/status-badge";
import { PhotoBackdrop } from "@/app/_components/ui/photo-backdrop";
import { listLoans, type AssetLoan } from "@/lib/asset-loans";
import { getCurrentUser } from "@/lib/auth";
import { formatThaiDate } from "@/lib/date-format";
import { getAssetFacilityScopeIds } from "@/lib/facility-scope";
import { LOAN_STATE_LABELS, LOAN_STATE_TONES, loanState, RETURN_CONDITION_LABELS } from "@/lib/loan-options";
import { canManageAssetRecord, canMutateAssets } from "@/lib/permissions";
import { hasPermission } from "@/lib/role-permissions";
import { TablePagination } from "@/app/_components/ui/data-table";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { pageHref, paginate, readPage } from "@/lib/table-sort";
import { CancelLoanButton, ReturnLoanForm } from "./_components/loan-forms";

// listLoans clamps its limit to 1,000 rows, so that is the effective cap.
const LIST_CAP = 1000;
const ACTIVE_PREFIX = "a";

const HISTORY_COLUMNS: DataTableColumn[] = [
  { id: "asset", header: "ครุภัณฑ์" },
  { id: "borrower", header: "ผู้ยืม" },
  { id: "loaned", header: "ยืม – กำหนดคืน", firstDesc: true },
  { id: "returned", header: "คืนเมื่อ", firstDesc: true },
  { id: "condition", header: "สภาพ / สถานะ" },
];
const HISTORY_CSV_HEADERS = ["ครุภัณฑ์", "เลขทะเบียน", "ผู้ยืม", "หน่วยงานผู้ยืม", "วันที่ยืม", "กำหนดคืน", "คืนเมื่อ", "คืนช้า", "สภาพ / สถานะ", "หมายเหตุการคืน"];

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function LoanState({ loan }: { loan: AssetLoan }) {
  const { state, daysLeft } = loanState(loan);
  const detail = state === "overdue" ? ` ${(-daysLeft).toLocaleString("th-TH")} วัน` : state === "due-soon" ? ` (อีก ${daysLeft.toLocaleString("th-TH")} วัน)` : "";
  return <StatusBadge tone={LOAN_STATE_TONES[state]}>{LOAN_STATE_LABELS[state]}{detail}</StatusBadge>;
}

export default async function LoansPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!(await hasPermission(user.role, "loans.view"))) redirect("/dashboard");
  const scopeIds = getAssetFacilityScopeIds(user);
  if (scopeIds === null) redirect("/profile");
  const canManage = canMutateAssets(user) && (await hasPermission(user.role, "loans.manage"));

  const [active, history] = await Promise.all([
    listLoans({ facilityIds: scopeIds, status: "OnLoan", limit: LIST_CAP }),
    listLoans({ facilityIds: scopeIds, limit: LIST_CAP }),
  ]);
  const params = await searchParams;
  const returned = history.rows.filter((loan) => loan.status !== "OnLoan");
  const overdue = active.rows.filter((loan) => loanState(loan).state === "overdue").length;
  const activePaged = paginate(active.rows, readPage(params, ACTIVE_PREFIX));

  const historyRows: DataTableRow[] = returned.map((loan) => {
    const late = Boolean(loan.returnedOn) && loan.returnedOn > loan.dueOn;
    const conditionLabel = loan.status === "Cancelled" ? "ยกเลิก" : loan.returnCondition ? RETURN_CONDITION_LABELS[loan.returnCondition] : "คืนแล้ว";
    const conditionBadge = <StatusBadge tone={loan.status === "Cancelled" ? "neutral" : loan.returnCondition === "Damaged" ? "danger" : "success"}>{conditionLabel}</StatusBadge>;
    const returnedText = loan.returnedOn ? formatThaiDate(loan.returnedOn) : "-";
    const assetLink = <Link href={`/assets/${loan.assetId}`} className="font-medium hover:underline">{loan.assetName}</Link>;
    return {
      id: loan.id,
      search: `${loan.assetName} ${loan.assetNumber} ${loan.borrowerName} ${loan.borrowerUnit ?? ""}`,
      filter: { condition: conditionLabel, unit: loan.borrowerUnit || null },
      sort: {
        asset: loan.assetName,
        borrower: loan.borrowerName,
        loaned: loan.loanedOn,
        returned: loan.returnedOn || null,
        // ยกเลิก → ชำรุด → คืนปกติ
        condition: loan.status === "Cancelled" ? 0 : loan.returnCondition === "Damaged" ? 1 : 2,
      },
      csv: [loan.assetName, loan.assetNumber, loan.borrowerName, loan.borrowerUnit ?? "", formatThaiDate(loan.loanedOn), formatThaiDate(loan.dueOn), returnedText, late ? "ช้า" : "", conditionLabel, loan.returnNote ?? ""],
      cells: {
        asset: <>{assetLink}<p className="font-mono text-xs text-[var(--muted)]">{loan.assetNumber}</p></>,
        borrower: <>{loan.borrowerName}<p className="text-xs text-[var(--muted)]">{loan.borrowerUnit}</p></>,
        loaned: <span className="text-xs">{formatThaiDate(loan.loanedOn)} – {formatThaiDate(loan.dueOn)}</span>,
        returned: <span className="text-xs">{returnedText}{late ? <span className="ml-1 text-rose-700">(ช้า)</span> : null}</span>,
        condition: <div className="text-xs">{conditionBadge}{loan.returnNote ? <p className="mt-1 text-[var(--muted)]">{loan.returnNote}</p> : null}</div>,
      },
      card: (
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {assetLink}
              <p className="font-mono text-xs text-[var(--muted)]">{loan.assetNumber}</p>
            </div>
            <div className="shrink-0">{conditionBadge}</div>
          </div>
          <p className="text-sm">ผู้ยืม <b>{loan.borrowerName}</b>{loan.borrowerUnit ? ` · ${loan.borrowerUnit}` : ""}</p>
          <p className="text-xs text-[var(--muted)]">ยืม {formatThaiDate(loan.loanedOn)} – {formatThaiDate(loan.dueOn)} · คืน {returnedText}{late ? <span className="ml-1 text-rose-700">(ช้า)</span> : null}</p>
          {loan.returnNote ? <p className="text-xs text-[var(--muted)]">{loan.returnNote}</p> : null}
        </div>
      ),
    };
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6">
      <div className="relative isolate overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-5 py-5 sm:px-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PhotoBackdrop image="office-desk" fade="left" />
        <div>
          <h1 data-staff-tour="loans" className="section-title flex items-center gap-2 text-3xl font-semibold"><AppIcon name="repeat" className="h-7 w-7 text-[var(--primary)]" /> ยืม-คืนครุภัณฑ์</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">ครุภัณฑ์ที่ให้หน่วยงานหรือบุคคลอื่นยืมใช้ชั่วคราว กำหนดคืน และสภาพเมื่อรับคืน</p>
        </div>
        {canManage && <Link href="/loans/new" data-staff-tour="loans-new" className="primary-action"><AppIcon name="plus" className="h-4 w-4" /> บันทึกการยืม</Link>}
      </div>

      {!active.schemaReady ? (
        <p className="glass-panel rounded-2xl p-5 text-sm text-amber-700">ยังไม่ได้เปิดใช้การยืม-คืน (ต้องรัน database/add_registry_completeness.sql)</p>
      ) : (
        <>
          <section className="glass-panel overflow-hidden rounded-2xl" aria-labelledby="active-heading">
            <div className="border-b border-black/6 px-5 py-3">
              <h2 id="active-heading" className="font-semibold">กำลังถูกยืม <span className="ml-1 text-sm font-normal text-[var(--muted)]">{active.rows.length} รายการ{overdue ? ` · เกินกำหนด ${overdue}` : ""}</span></h2>
            </div>
            {active.rows.length === 0 ? (
              <div className="relative isolate overflow-hidden px-5 py-10 text-center text-sm text-[var(--muted)]">
                <PhotoBackdrop image="office-desk" fade="bottom" />
                <EmptyHint
                  icon="repeat"
                  title="ไม่มีครุภัณฑ์ที่ถูกยืมอยู่"
                  description={canManage
                    ? "เมื่อให้หน่วยงานหรือบุคคลอื่นยืมใช้ชั่วคราว กด บันทึกการยืม แล้วระบุผู้ยืมและกำหนดคืน รายการจะแสดงที่นี่จนกว่าจะรับคืน"
                    : "รายการยืมจะแสดงที่นี่เมื่อเจ้าหน้าที่ของหน่วยงานบันทึกการยืม"}
                  actions={canManage ? [{ href: "/loans/new", label: "บันทึกการยืม", icon: "plus", primary: true }] : []}
                />
              </div>
            ) : (
              <ul className="divide-y divide-black/5">
                {activePaged.rows.map((loan) => (
                  <li key={loan.id} className="space-y-2 px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={`/assets/${loan.assetId}`} className="font-medium hover:underline">{loan.assetName}</Link>
                        <p className="font-mono text-xs text-[var(--muted)]">{loan.assetNumber} · {loan.facilityName}</p>
                        <p className="mt-1 text-sm">ผู้ยืม <b>{loan.borrowerName}</b>{loan.borrowerUnit ? ` · ${loan.borrowerUnit}` : ""}{loan.borrowerContact ? ` · ${loan.borrowerContact}` : ""}</p>
                        <p className="text-xs text-[var(--muted)]">ยืม {formatThaiDate(loan.loanedOn)} · กำหนดคืน {formatThaiDate(loan.dueOn)} · {loan.purpose}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <LoanState loan={loan} />
                        {canManage && canManageAssetRecord(user, loan.facilityId) && <CancelLoanButton loanId={loan.id} />}
                      </div>
                    </div>
                    {canManage && canManageAssetRecord(user, loan.facilityId) && <ReturnLoanForm loanId={loan.id} loanedOn={loan.loanedOn} />}
                  </li>
                ))}
              </ul>
            )}
            <TablePagination {...activePaged} hrefFor={(page) => pageHref("/loans", params, page, ACTIVE_PREFIX)} label="แบ่งหน้ารายการที่กำลังถูกยืม" className="border-t border-black/6" />
            {active.rows.length >= LIST_CAP && (
              <p className="border-t border-black/6 px-4 py-2 text-xs text-amber-700">แสดง {LIST_CAP.toLocaleString("th-TH")} รายการแรกตามกำหนดคืน</p>
            )}
          </section>

          <section className="flex flex-col gap-2" aria-labelledby="history-heading">
            <h2 id="history-heading" className="px-1 font-semibold">คืนแล้วล่าสุด</h2>
            {returned.length === 0 ? (
              <div className="glass-panel relative isolate overflow-hidden rounded-2xl px-5 py-10 text-center text-sm text-[var(--muted)]">
                <PhotoBackdrop image="office-desk" fade="bottom" />
                <EmptyHint
                  icon="history"
                  title="ยังไม่มีประวัติการคืน"
                  description="เมื่อกดรับคืนในรายการ กำลังถูกยืม ด้านบน พร้อมระบุสภาพ ประวัติจะแสดงที่นี่"
                />
              </div>
            ) : (
              <DataTable
                caption="ประวัติการคืนครุภัณฑ์"
                columns={HISTORY_COLUMNS}
                rows={historyRows}
                numbered
                initialSort={{ key: "returned", dir: "desc" }}
                searchPlaceholder="ค้นหาครุภัณฑ์ เลขทะเบียน ผู้ยืม หรือหน่วยงานผู้ยืม"
                filters={[
                  { id: "condition", label: "สภาพ / สถานะ" },
                  { id: "unit", label: "หน่วยงานผู้ยืม", searchable: true },
                ]}
                csvName="ประวัติการคืนครุภัณฑ์-ATACS"
                csvHeaders={HISTORY_CSV_HEADERS}
                emptyText={<EmptyHint icon="search" title="ไม่พบประวัติการคืนที่ตรงกับคำค้นหาหรือตัวกรอง" description="ลองลบคำค้นหา หรือกด ล้างตัวกรอง" />}
              />
            )}
            {history.rows.length >= LIST_CAP && (
              <p className="px-1 text-xs text-amber-700">ดึงข้อมูลการยืมสูงสุด {LIST_CAP.toLocaleString("th-TH")} รายการ ประวัติที่เก่ากว่านี้อาจไม่แสดง</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
