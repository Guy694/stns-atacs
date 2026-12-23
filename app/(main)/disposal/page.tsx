import Link from "next/link";
import { redirect } from "next/navigation";

import { AppIcon } from "@/app/_components/ui/icon";
import { EmptyHint } from "@/app/_components/ui/empty-hint";
import { StatusBadge } from "@/app/_components/ui/status-badge";
import { PhotoBackdrop } from "@/app/_components/ui/photo-backdrop";
import { assetStatusLabel, assetStatusTone } from "@/lib/asset-status";
import { getCurrentUser } from "@/lib/auth";
import { getAssetById, listAssets } from "@/lib/assets";
import { getDisposalRequest, listAwaitingExecution, listDisposalRequests, type DisposalRequest } from "@/lib/asset-disposals";
import { fiscalYearOf } from "@/lib/asset-valuation";
import { isTerminalAssetStatus } from "@/lib/asset-status";
import { formatThaiDate, formatThaiDateTime } from "@/lib/date-format";
import { DISPOSAL_REQUEST_TYPE_LABELS, DISPOSAL_STATUS_LABELS, DISPOSAL_STATUS_TONES, disposalMethodLabel } from "@/lib/disposal-options";
import { getFacilityScopeId } from "@/lib/facility-scope";
import { canManageAsset, canMutateAssets } from "@/lib/permissions";
import { hasPermission } from "@/lib/role-permissions";
import { withBasePath } from "@/lib/base-path";
import { DisposalForm } from "./_components/disposal-form";
import { CancelDisposalForm, DisposalDecisionForm, DisposalExecutionForm } from "./_components/disposal-decision-form";
import { todayBangkok } from "@/lib/local-date";
import { DataTable, type DataTableColumn, type DataTableFilter, type DataTableRow } from "@/app/_components/ui/data-table-client";

// listDisposalRequests / listAwaitingExecution clamp their limit to 1,000 rows, so that is the effective cap.
const LIST_CAP = 1000;
const STATUS_RANK: Record<string, number> = { Pending: 0, Approved: 1, Rejected: 2, Cancelled: 3 };

const baht = (value: number | null) => (value === null ? "-" : value.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

const REQUEST_COLUMNS: DataTableColumn[] = [
  { id: "id", header: "คำขอ", firstDesc: true },
  { id: "asset", header: "ทรัพย์สิน" },
  { id: "type", header: "ประเภท" },
  { id: "value", header: "มูลค่าสุทธิ", align: "right", firstDesc: true },
  { id: "by", header: "ผู้เสนอ" },
  { id: "status", header: "สถานะ", align: "center" },
];
const REQUEST_CSV_HEADERS = ["เลขที่คำขอ", "วันที่เสนอ", "ทรัพย์สิน", "เลขทะเบียน", "หน่วยงาน", "ประเภท", "วิธีการจำหน่าย", "มูลค่าสุทธิ (บาท)", "ผู้เสนอ", "สถานะ"];

function RequestTable({ rows: allRows, empty, emptyHint, caption, csvName, statusFilter = false, capped = false }: { rows: DisposalRequest[]; empty: string; emptyHint?: string; caption: string; csvName: string; statusFilter?: boolean; capped?: boolean }) {
  if (allRows.length === 0) {
    return (
      <div className="glass-panel relative isolate overflow-hidden rounded-2xl px-5 py-10 text-center text-sm text-[var(--muted)]">
        <PhotoBackdrop image="office-desk" fade="bottom" />
        <EmptyHint icon="archive" title={empty} description={emptyHint} />
      </div>
    );
  }
  const rows: DataTableRow[] = allRows.map((row) => {
    const typeLabel = DISPOSAL_REQUEST_TYPE_LABELS[row.requestType];
    const methodLabel = row.disposalMethod ? disposalMethodLabel(row.disposalMethod) : "";
    const statusLabel = DISPOSAL_STATUS_LABELS[row.status];
    const statusBadge = <StatusBadge tone={DISPOSAL_STATUS_TONES[row.status]}>{statusLabel}</StatusBadge>;
    const requestLink = <Link href={`/disposal?requestId=${row.id}`} className="font-mono text-xs font-semibold text-[var(--primary)] hover:underline">#{row.id}</Link>;
    const assetLink = <Link href={`/assets/${row.assetId}`} className="font-medium hover:underline">{row.assetName}</Link>;
    return {
      id: row.id,
      search: `#${row.id} ${row.assetName} ${row.assetRegistrationNo} ${row.facilityName} ${typeLabel} ${methodLabel} ${row.requestedBy}`,
      filter: { status: statusLabel, type: typeLabel, facility: row.facilityName },
      sort: { id: row.requestedAt, asset: row.assetName, type: typeLabel, value: row.bookValue, by: row.requestedBy, status: STATUS_RANK[row.status] ?? 9 },
      csv: [row.id, formatThaiDate(row.requestedAt), row.assetName, row.assetRegistrationNo, row.facilityName, typeLabel, methodLabel, row.bookValue, row.requestedBy, statusLabel],
      cells: {
        id: <>{requestLink}<p className="text-xs text-[var(--muted)]">{formatThaiDate(row.requestedAt)}</p></>,
        asset: <>{assetLink}<p className="font-mono text-xs text-[var(--muted)]">{row.assetRegistrationNo} · {row.facilityName}</p></>,
        type: <div className="text-xs">{typeLabel}{methodLabel ? <p className="text-[var(--muted)]">{methodLabel}</p> : null}</div>,
        value: <span className="text-xs">{baht(row.bookValue)}</span>,
        by: <span className="text-xs text-[var(--muted)]">{row.requestedBy}</span>,
        status: statusBadge,
      },
      card: (
        <div className="space-y-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {assetLink}
              <p className="font-mono text-xs text-[var(--muted)]">{row.assetRegistrationNo} · {row.facilityName}</p>
            </div>
            <div className="shrink-0">{statusBadge}</div>
          </div>
          <p className="text-xs">{typeLabel}{methodLabel ? ` · ${methodLabel}` : ""} · มูลค่าสุทธิ {baht(row.bookValue)}</p>
          <p className="text-xs text-[var(--muted)]">{requestLink} · {formatThaiDate(row.requestedAt)} · {row.requestedBy}</p>
        </div>
      ),
    };
  });
  const filters: DataTableFilter[] = [
    ...(statusFilter ? [{ id: "status", label: "สถานะ" }] : []),
    { id: "type", label: "ประเภท" },
    { id: "facility", label: "หน่วยงาน", searchable: true },
  ];
  return (
    <>
      <DataTable
        caption={caption}
        columns={REQUEST_COLUMNS}
        rows={rows}
        numbered
        searchPlaceholder="ค้นหาเลขที่คำขอ ทรัพย์สิน เลขทะเบียน หน่วยงาน หรือผู้เสนอ"
        filters={filters}
        csvName={csvName}
        csvHeaders={REQUEST_CSV_HEADERS}
        emptyText={<EmptyHint icon="search" title="ไม่พบคำขอที่ตรงกับคำค้นหาหรือตัวกรอง" description="ลองลบคำค้นหา หรือกด ล้างตัวกรอง" />}
      />
      {capped && (
        <p className="px-1 text-xs text-amber-700">แสดงสูงสุด {LIST_CAP.toLocaleString("th-TH")} รายการ ดูรายการทั้งหมดได้ในรายงาน</p>
      )}
    </>
  );
}

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(p: Record<string, string | string[] | undefined>, key: string) {
  const v = p[key];
  return Array.isArray(v) ? v[0] : (v ?? "");
}

export default async function DisposalPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canMutateAssets(user)) redirect("/assets");
  const [canRequest, canApprove] = await Promise.all([hasPermission(user.role, "disposal.manage"), hasPermission(user.role, "disposal.approve")]);
  if (!canRequest && !canApprove) redirect("/assets");
  const canMutate = canRequest;
  const facilityScopeId = getFacilityScopeId(user);
  if (facilityScopeId === null) redirect("/profile");

  const params = await searchParams;
  const q = readParam(params, "q");
  const assetId = Number(readParam(params, "assetId")) || 0;
  const requestId = Number(readParam(params, "requestId")) || 0;
  const scopeIds = facilityScopeId ? [facilityScopeId] : undefined;

  // ── View: one request ─────────────────────────────────────────────────
  if (requestId) {
    let request: DisposalRequest | null = null;
    let schemaReady = true;
    try { request = await getDisposalRequest(requestId); } catch { schemaReady = false; }
    if (!request || !canManageAsset(user, request.facilityId)) {
      return (
        <div className="mx-auto max-w-2xl py-20 text-center text-[var(--muted)]">
          {schemaReady ? "ไม่พบคำขอหรือคุณไม่มีสิทธิ์เข้าถึง" : "ยังไม่ได้เปิดใช้คำขอจำหน่าย (ต้องรัน database/add_asset_lifecycle.sql)"} —{" "}
          <Link href="/disposal" className="text-[var(--primary)] hover:underline">กลับ</Link>
        </div>
      );
    }
    const isOwn = request.requestedByUserId !== null && Number(request.requestedByUserId) === Number(user.id);
    const pendingRequest = request.status === "Pending";
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
        <div>
          <nav className="mb-3 flex items-center gap-2 text-xs text-[var(--muted)]">
            <Link href="/disposal" className="hover:text-[var(--foreground)]">จำหน่าย/สูญหาย</Link><span>/</span><span>คำขอ #{request.id}</span>
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="section-title text-3xl font-semibold">คำขอ{DISPOSAL_REQUEST_TYPE_LABELS[request.requestType]} #{request.id}</h1>
            <StatusBadge tone={DISPOSAL_STATUS_TONES[request.status]}>{DISPOSAL_STATUS_LABELS[request.status]}</StatusBadge>
          </div>
        </div>
        <section className="glass-panel grid gap-4 rounded-2xl p-6 text-sm sm:grid-cols-2">
          <div><p className="text-xs text-[var(--muted)]">ทรัพย์สิน</p><Link href={`/assets/${request.assetId}`} className="font-semibold hover:underline">{request.assetName}</Link><p className="font-mono text-xs text-[var(--muted)]">{request.assetRegistrationNo}</p></div>
          <div><p className="text-xs text-[var(--muted)]">หน่วยงาน</p><p className="font-semibold">{request.facilityName}</p></div>
          <div><p className="text-xs text-[var(--muted)]">วิธีการจำหน่าย</p><p>{request.requestType === "Lost" ? "จำหน่ายเป็นสูญ (สูญหาย)" : disposalMethodLabel(request.disposalMethod)}</p></div>
          <div><p className="text-xs text-[var(--muted)]">วันที่{request.requestType === "Lost" ? "ตรวจพบ" : "เสนอ"}</p><p>{formatThaiDate(request.eventDate)}</p></div>
          <div><p className="text-xs text-[var(--muted)]">ราคาทุน</p><p className="tabular-nums">{baht(request.purchasePrice)}</p></div>
          <div><p className="text-xs text-[var(--muted)]">มูลค่าสุทธิโดยประมาณ ณ วันที่เสนอ</p><p className="tabular-nums">{baht(request.bookValue)}</p></div>
          <div className="sm:col-span-2"><p className="text-xs text-[var(--muted)]">เหตุผล</p><p className="whitespace-pre-line">{request.reason}</p></div>
          <div><p className="text-xs text-[var(--muted)]">ผู้เสนอ</p><p>{request.requestedBy} · {formatThaiDateTime(request.requestedAt)}</p></div>
          {!pendingRequest && <div><p className="text-xs text-[var(--muted)]">ผู้พิจารณา</p><p>{request.decidedBy || "-"} · {formatThaiDateTime(request.decidedAt)}</p></div>}
          {request.approvalDocumentNo && <div><p className="text-xs text-[var(--muted)]">เลขที่หนังสืออนุมัติ</p><p>{request.approvalDocumentNo}</p></div>}
          {request.proceedsAmount !== null && <div><p className="text-xs text-[var(--muted)]">เงินที่ได้รับ</p><p className="tabular-nums">{baht(request.proceedsAmount)}</p></div>}
          {request.decisionNote && <div className="sm:col-span-2"><p className="text-xs text-[var(--muted)]">ความเห็นผู้พิจารณา</p><p className="whitespace-pre-line">{request.decisionNote}</p></div>}
          {request.factFindingNote && <div className="sm:col-span-2"><p className="text-xs text-[var(--muted)]">ผลการสอบหาข้อเท็จจริง</p><p className="whitespace-pre-line">{request.factFindingNote}</p></div>}
          {request.executedOn && (
            <div className="sm:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
              <p className="text-xs font-semibold text-emerald-800">ดำเนินการจำหน่ายแล้ว</p>
              <p className="mt-1">วันที่ {formatThaiDate(request.executedOn)}{request.executionDocumentNo ? ` · หลักฐาน ${request.executionDocumentNo}` : ""}{request.proceedsAmount !== null ? ` · เงินที่ได้รับ ${baht(request.proceedsAmount)} บาท` : ""}</p>
              {request.executionNote && <p className="mt-1 whitespace-pre-line text-[var(--muted)]">{request.executionNote}</p>}
              <p className="mt-1 text-xs text-[var(--muted)]">บันทึกโดย {request.executedBy || "-"}</p>
            </div>
          )}
        </section>
        {request.status === "Approved" && request.requestType === "Disposed" && (canRequest || canApprove) && (
          request.executedOn ? (
            <details className="glass-panel rounded-2xl p-6">
              <summary className="cursor-pointer font-semibold">แก้ไขผลการจำหน่าย</summary>
              <div className="mt-3"><DisposalExecutionForm requestId={request.id} defaults={{ executedOn: request.executedOn, documentNo: request.executionDocumentNo, proceedsAmount: request.proceedsAmount, note: request.executionNote }} /></div>
            </details>
          ) : (
            <section className="glass-panel rounded-2xl p-6">
              <h2 className="mb-1 font-semibold">บันทึกผลการจำหน่าย</h2>
              <p className="mb-3 text-xs text-[var(--muted)]">เมื่อขาย แลกเปลี่ยน โอน หรือทำลายเรียบร้อยแล้ว ให้บันทึกวันที่ หลักฐาน และเงินที่ได้รับ (นำส่งเป็นรายได้ตามระเบียบ)</p>
              <DisposalExecutionForm requestId={request.id} defaults={{ proceedsAmount: request.proceedsAmount }} />
            </section>
          )
        )}
        {pendingRequest && canApprove && !isOwn && (
          <section className="glass-panel rounded-2xl p-6">
            <h2 className="mb-3 font-semibold">พิจารณาคำขอ</h2>
            <DisposalDecisionForm requestId={request.id} requestType={request.requestType} />
          </section>
        )}
        {pendingRequest && canApprove && isOwn && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">คุณเป็นผู้เสนอคำขอนี้ ต้องให้ผู้มีสิทธิ์อนุมัติคนอื่นพิจารณา</p>
        )}
        {pendingRequest && (isOwn || canApprove) && <div><CancelDisposalForm requestId={request.id} /></div>}
      </div>
    );
  }

  // ── View: disposal form for a specific asset ───────────────────────────
  if (assetId) {
    const asset = await getAssetById(assetId);
    if (!asset) {
      return (
        <div className="mx-auto max-w-2xl py-20 text-center text-[var(--muted)]">
          ไม่พบทรัพย์สิน ID {assetId} —{" "}
          <Link href="/disposal" className="text-[var(--primary)] hover:underline">ค้นหาใหม่</Link>
        </div>
      );
    }

    if (!canManageAsset(user, asset.facilityId)) {
      return (
        <div className="mx-auto max-w-2xl py-20 text-center text-[var(--muted)]">
          คุณไม่มีสิทธิ์ดำเนินการทรัพย์สินของหน่วยงานนี้ —{" "}
          <Link href="/disposal" className="text-[var(--primary)] hover:underline">ค้นหาใหม่</Link>
        </div>
      );
    }

    if (!canMutate || isTerminalAssetStatus(asset.currentStatus)) {
      return (
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6">
          <div>
            <h1 className="section-title text-3xl font-semibold">บันทึกการดำเนินการ</h1>
          </div>
          <div className="glass-panel rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
            {canMutate ? "ทรัพย์สินนี้จำหน่ายหรือบันทึกสูญหายแล้ว" : "บัญชีของคุณไม่มีสิทธิ์บันทึกชำรุดหรือเสนอจำหน่าย"}
          </div>
        </div>
      );
    }
    const assetRequests = await listDisposalRequests({ assetId: asset.id, status: "Pending", limit: 1 });
    const pendingForAsset = assetRequests.rows[0];

    return (
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6">
        <div>
          <nav className="flex items-center gap-2 text-xs text-[var(--muted)] mb-3">
            <Link href="/disposal" className="hover:text-[var(--foreground)]">จำหน่าย/ชำรุด/สูญหาย</Link>
            <span>/</span>
            <span>{asset.assetNumber}</span>
          </nav>
          <h1 className="section-title text-3xl font-semibold">บันทึกการดำเนินการ</h1>
        </div>
        <div className="glass-panel rounded-2xl p-6">
          {pendingForAsset && (
            <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              มีคำขอ{DISPOSAL_REQUEST_TYPE_LABELS[pendingForAsset.requestType]}รออนุมัติ{" "}
              <Link href={`/disposal?requestId=${pendingForAsset.id}`} className="font-semibold underline">#{pendingForAsset.id}</Link>
            </p>
          )}
          <DisposalForm asset={asset} defaultType={readParam(params, "type")} hasPendingRequest={Boolean(pendingForAsset)} />
        </div>
      </div>
    );
  }

  // ── View: search ───────────────────────────────────────────────────────
  const [results, pendingList, decidedList, awaiting] = await Promise.all([
    q ? listAssets({ search: q, facilityId: facilityScopeId }) : Promise.resolve([]),
    listDisposalRequests({ facilityIds: scopeIds, status: "Pending", limit: LIST_CAP }),
    listDisposalRequests({ facilityIds: scopeIds, limit: LIST_CAP }),
    listAwaitingExecution(scopeIds, LIST_CAP),
  ]);
  const currentFy = fiscalYearOf(todayBangkok());
  const decided = decidedList.rows.filter((row) => row.status !== "Pending");

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6">
      <div className="relative isolate overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-5 py-5 sm:px-6">
        <PhotoBackdrop image="it-storage" fade="left" />
        <h1 className="section-title flex items-center gap-2 text-3xl font-semibold"><AppIcon name="archive" className="h-7 w-7 text-[var(--primary)]" /> จำหน่าย / ชำรุด / สูญหาย</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">ค้นหาทรัพย์สินที่ต้องการดำเนินการ</p>
      </div>

      {canMutate && <form method="GET" className="glass-panel flex gap-3 rounded-2xl p-4">
        <label htmlFor="disposal-search" className="sr-only">ค้นหาทรัพย์สิน</label>
        <input
          id="disposal-search"
          name="q"
          defaultValue={q}
          autoFocus
          placeholder="ค้นหาชื่อ / เลขทะเบียน / ประเภท…"
          className="filter-control min-w-0 flex-1"
        />
        <button type="submit" className="primary-action action-sm">
          <AppIcon name="search" className="h-4 w-4" /> ค้นหา
        </button>
      </form>}

      {q && results.length === 0 && (
        <div className="glass-panel relative isolate overflow-hidden rounded-2xl p-10 text-center text-[var(--muted)]">
          <PhotoBackdrop image="it-storage" fade="bottom" />
          <AppIcon name="search" className="mx-auto mb-3 h-8 w-8 text-[var(--primary)]" />
          <p>ไม่พบทรัพย์สินที่ตรงกับ &quot;{q}&quot;</p>
        </div>
      )}

      {results.length > 0 && (
        <div className="glass-panel overflow-hidden rounded-2xl">
          <div className="border-b border-black/6 px-5 py-3">
            <span className="font-semibold">ผลการค้นหา</span>
            <span className="ml-2 text-sm text-[var(--muted)]">{results.length} รายการ</span>
          </div>
          <div className="divide-y divide-black/4">
            {results.map((asset) => (
              <div key={asset.id} className="flex items-center justify-between px-5 py-3 transition hover:bg-white/50">
                <div>
                  <p className="text-sm font-medium">{asset.assetName}</p>
                  <p className="font-mono text-xs text-[var(--muted)]">{asset.assetNumber}</p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">{asset.facilityName} · อ.{asset.districtName}</p>
                </div>
                <div className="ml-4 flex items-center gap-3">
                  <StatusBadge tone={assetStatusTone(asset.currentStatus)}>
                    {assetStatusLabel(asset.currentStatus)}
                  </StatusBadge>
                  {canMutate ? (
                    <Link
                      href={`/disposal?assetId=${asset.id}`}
                      className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
                    >
                      ดำเนินการ <AppIcon name="arrow-right" className="h-4 w-4" />
                    </Link>
                  ) : (
                    <span className="rounded-xl border border-stone-300 bg-stone-100 px-4 py-2 text-xs font-medium text-stone-500">
                      ดูข้อมูลเท่านั้น
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!q && canMutate && (
        <div className="glass-panel relative isolate overflow-hidden rounded-2xl p-10 text-center text-[var(--muted)]">
          <PhotoBackdrop image="office-desk" fade="bottom" />
          <AppIcon name="clipboard-check" className="mx-auto mb-3 h-10 w-10 text-[var(--primary)]" />
          <p className="text-sm">ป้อนชื่อหรือรหัสทรัพย์สินเพื่อเริ่มต้น</p>
        </div>
      )}

      {!pendingList.schemaReady ? (
        <p className="glass-panel rounded-2xl p-5 text-sm text-amber-700">ยังไม่ได้เปิดใช้คำขอจำหน่ายแบบอนุมัติ (ต้องรัน database/add_asset_lifecycle.sql)</p>
      ) : (
        <>
          <section className="flex flex-col gap-2">
            <div className="px-1">
              <h2 className="font-semibold">คำขอรออนุมัติ <span className="ml-1 text-sm font-normal text-[var(--muted)]">{pendingList.rows.length} รายการ</span></h2>
              {canApprove && <p className="mt-0.5 text-xs text-[var(--muted)]">เลือกหมายเลขคำขอเพื่อพิจารณาอนุมัติหรือไม่อนุมัติ</p>}
            </div>
            <RequestTable rows={pendingList.rows} empty="ไม่มีคำขอรออนุมัติ" emptyHint={canMutate ? "เสนอจำหน่ายได้โดยค้นหาทรัพย์สินในช่องด้านบน แล้วกด ดำเนินการ คำขอจะรอผู้มีสิทธิ์อนุมัติที่นี่" : "คำขอใหม่ที่เจ้าหน้าที่เสนอจำหน่ายจะแสดงที่นี่เพื่อให้พิจารณา"} caption="คำขอรออนุมัติ" csvName="คำขอจำหน่ายรออนุมัติ-ATACS" capped={pendingList.rows.length >= LIST_CAP} />
          </section>
          {awaiting.length > 0 && (
            <section id="awaiting-execution" className="flex flex-col gap-2">
              <div className="px-1">
                <h2 className="font-semibold">อนุมัติแล้ว รอบันทึกผลการจำหน่าย <span className="ml-1 text-sm font-normal text-[var(--muted)]">{awaiting.length} รายการ</span></h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">เลือกหมายเลขคำขอเพื่อบันทึกวันที่ขาย/โอน/ทำลาย เลขที่หลักฐาน และเงินที่ได้รับ</p>
              </div>
              <RequestTable rows={awaiting} empty="" caption="คำขออนุมัติแล้ว รอบันทึกผลการจำหน่าย" csvName="คำขอจำหน่ายรอบันทึกผล-ATACS" capped={awaiting.length >= LIST_CAP} />
            </section>
          )}
          <section className="glass-panel rounded-2xl p-5">
            <h2 className="font-semibold">เอกสารจำหน่าย (Excel)</h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">พิมพ์แนบบันทึกขออนุมัติ หรือรายงานผลการจำหน่ายประจำปี{facilityScopeId ? "" : " (ทุกหน่วยงาน)"}</p>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <a href={withBasePath("/api/export/disposal/?type=pending")} title="ดาวน์โหลดรายการขออนุมัติจำหน่าย (Excel)" className="secondary-action gap-2">
                <AppIcon name="download" className="h-4 w-4" /> รายการขออนุมัติจำหน่าย ({pendingList.rows.length})
              </a>
              <form method="GET" action={withBasePath("/api/export/disposal/")} className="flex items-end gap-2">
                <input type="hidden" name="type" value="annual" />
                <label className="text-xs text-[var(--muted)]">ปีงบประมาณ
                  <select name="fy" defaultValue={String(currentFy)} className="filter-control">
                    {Array.from({ length: 5 }, (_, index) => currentFy - index).map((year) => <option key={year} value={year}>{year}</option>)}
                  </select>
                </label>
                <button type="submit" title="ดาวน์โหลดรายงานการจำหน่ายประจำปี (Excel)" className="secondary-action action-sm gap-2">
                  <AppIcon name="download" className="h-4 w-4" /> รายงานการจำหน่ายประจำปี
                </button>
              </form>
            </div>
          </section>
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-semibold">ผลการพิจารณาล่าสุด</h2>
              <Link href="/reports?view=disposal" className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline">ดูรายงาน <AppIcon name="arrow-right" className="h-3.5 w-3.5" /></Link>
            </div>
            <RequestTable rows={decided} empty="ยังไม่มีผลการพิจารณา" emptyHint="เมื่ออนุมัติหรือไม่อนุมัติคำขอ ผลจะแสดงที่นี่ และดูย้อนหลังได้ในรายงานการจำหน่าย" caption="ผลการพิจารณาล่าสุด" csvName="ผลการพิจารณาจำหน่าย-ATACS" statusFilter capped={decidedList.rows.length >= LIST_CAP} />
          </section>
        </>
      )}
    </div>
  );
}
