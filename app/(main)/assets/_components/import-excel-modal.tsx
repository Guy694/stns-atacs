"use client";

import Link from "next/link";
import { ImportRequiredRules } from "./import-required-rules";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ActionIconButton } from "@/app/_components/ui/action-icon-button";
import { FacilitySelect } from "@/app/_components/ui/facility-select";
import { AppIcon } from "@/app/_components/ui/icon";
import { withBasePath } from "@/lib/base-path";
import type { FacilityWorkGroupOption } from "@/lib/facility-work-groups";
import { useEscapeToClose } from "@/app/_components/ui/use-escape-to-close";
import { useModalA11y } from "@/app/_components/ui/use-modal-a11y";

type ImportIssue = { row: number; assetName: string; missing: string[]; duplicates: string[]; error?: string };

/** ผลขั้นตรวจสอบไฟล์ (ไม่มีการบันทึก) */
type CheckResult = { total: number; ready: number; problems: number; issues: ImportIssue[]; unknownColumns?: string[] };

type ImportResult = {
  issues?: ImportIssue[];
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{ row: number; message: string }>;
  /** คอลัมน์ในไฟล์ที่ระบบไม่รู้จัก (สะกดผิดหรือเพิ่มเอง) — ข้อมูลในคอลัมน์เหล่านี้จะไม่ถูกนำเข้า */
  unknownColumns?: string[];
};

type ImportFacility = { id: number; name: string; district_name: string | null; typecode?: string | null };

export default function ImportExcelModal({
  facilities,
  workGroups,
  fixedFacilityId,
}: {
  facilities: ImportFacility[];
  workGroups: FacilityWorkGroupOption[];
  fixedFacilityId?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [facilityId, setFacilityId] = useState(fixedFacilityId ? String(fixedFacilityId) : "");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const selectedFacility = facilities.find((facility) => String(facility.id) === facilityId);
  const selectedWorkGroups = facilityId
    ? workGroups.filter((workGroup) => String(workGroup.facilityId) === facilityId)
    : [];

  async function send(mode: "check" | "import") {
    if (!file || !facilityId) {
      setError("กรุณาเลือกไฟล์และหน่วยบริการ");
      return null;
    }
    const formData = new FormData();
    formData.append("file", file);
    formData.append("facilityId", facilityId);
    if (mode === "check") formData.append("mode", "check");
    const response = await fetch(withBasePath("/api/import/assets/"), { method: "POST", body: formData });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? (mode === "check" ? "ตรวจสอบไฟล์ไม่สำเร็จ" : "เกิดข้อผิดพลาดในการนำเข้า"));
      return null;
    }
    return data;
  }

  /** ขั้นที่ 1 (ทุกครั้ง): ตรวจข้อมูลจำเป็นและข้อมูลซ้ำทั้งไฟล์ ยังไม่บันทึก */
  async function handleCheck(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    setCheck(null);
    try {
      const data = await send("check");
      if (data) setCheck(data);
    } catch {
      setError("เกิดข้อผิดพลาดในการอัปโหลดไฟล์");
    } finally {
      setLoading(false);
    }
  }

  /** ขั้นที่ 2: นำเข้าจริง (เซิร์ฟเวอร์ตรวจซ้ำอีกครั้ง แถวที่มีปัญหาถูกข้าม) */
  async function handleImport() {
    if (loading || !check) return;
    setLoading(true);
    setError(null);
    try {
      const data = await send("import");
      if (data) {
        setResult(data);
        if (data.created + data.updated > 0) router.refresh();
      }
    } catch {
      setError("เกิดข้อผิดพลาดในการอัปโหลดไฟล์");
    } finally {
      setLoading(false);
    }
  }

  function resetCheck() {
    setCheck(null);
    setError(null);
  }

  function handleClose() {
    if (loading) return;
    setOpen(false);
    setFile(null);
    setResult(null);
    setCheck(null);
    setError(null);
    setFacilityId(fixedFacilityId ? String(fixedFacilityId) : "");
    if (fileRef.current) fileRef.current.value = "";
  }

  useEscapeToClose(open && !loading, handleClose);
  useModalA11y(open, dialogRef);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="secondary-action gap-2 whitespace-nowrap"
      >
        <AppIcon name="upload" className="h-4 w-4" /> นำเข้า CSV
      </button>

      {open && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="glass-panel max-h-[calc(100vh-2rem)] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl p-6"
            style={{ background: "white" }}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 id={titleId} className="text-lg font-bold" style={{ color: "var(--foreground)" }}>นำเข้าครุภัณฑ์จาก CSV</h2>
                <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>รองรับ CSV เป็นหลัก และรองรับ Excel (.xlsx, .xls) เพื่อใช้งานกับไฟล์เดิม</p>
              </div>
              <ActionIconButton
                icon="close"
                label="ปิดหน้าต่างนำเข้า CSV"
                onClick={handleClose}
                disabled={loading}
                className="border-transparent bg-transparent text-[var(--muted)] hover:bg-stone-100 hover:text-[var(--foreground)]"
              />
            </div>

            {!result ? (
              <form onSubmit={handleCheck} className="space-y-4">
                {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

                <ImportRequiredRules compact />

                <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
                  <p className="font-bold">การใช้คอลัมน์ รหัสอ้างอิงในระบบ</p>
                  <p className="mt-1 leading-6"><strong>เว้นว่าง</strong> สำหรับเพิ่มครุภัณฑ์ใหม่ ระบบจะสร้างรหัสให้เองหลังบันทึกข้อมูล ส่วนการ <strong>แก้ไขรายการเดิม</strong> ต้องใส่รหัสที่ได้จากการส่งออก CSV ของระบบ และรหัสนั้นต้องอยู่ในหน่วยบริการที่เลือกเท่านั้น</p>
                  <p className="mt-1 text-xs leading-5">ห้ามคาดเดาหรือกรอกรหัสใหม่เอง เพราะระบบจะไม่พบรายการสำหรับอัปเดตและจะข้ามแถวนั้น</p>
                </div>

                <div className="space-y-1">
                  <label htmlFor={`${titleId}-facility`} className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                    หน่วยบริการ <span className="text-red-500">*</span>
                  </label>
                  <FacilitySelect
                    id={`${titleId}-facility`}
                    disabled={loading || fixedFacilityId !== undefined}
                    value={facilityId}
                    onChange={(value) => { setFacilityId(value); resetCheck(); }}
                    facilities={facilities.map((facility) => ({ id: facility.id, name: facility.name, typecode: facility.typecode, districtName: facility.district_name }))}
                    placeholder="พิมพ์ค้นหาหน่วยบริการ…"
                    required
                  />
                </div>

                {facilityId && (
                  <section aria-live="polite" className="overflow-hidden rounded-xl border border-amber-200 bg-amber-50">
                    <div className="border-b border-amber-200 px-4 py-3">
                      <p className="text-sm font-bold text-amber-950">Work Group ของ {selectedFacility?.name ?? "หน่วยบริการที่เลือก"}</p>
                      <p className="mt-1 text-xs leading-5 text-amber-900">
                        กรอกตัวเลขในคอลัมน์ <strong>รหัสกลุ่มงาน</strong>
                        {" "}หรือพิมพ์ชื่อในคอลัมน์ <strong>ชื่อกลุ่มงาน</strong> ก็ได้
                        {" "}(จำเป็นเฉพาะหน่วยบริการที่มีกลุ่มงาน)
                      </p>
                    </div>
                    {selectedWorkGroups.length > 0 ? (
                      <div className="max-h-44 overflow-y-auto bg-white">
                        <table className="w-full text-left text-sm">
                          <thead className="sticky top-0 bg-amber-50 text-xs text-amber-950">
                            <tr>
                              <th className="px-4 py-2 font-semibold">รหัสกลุ่มงาน</th>
                              <th className="px-4 py-2 font-semibold">ชื่อกลุ่มงาน</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedWorkGroups.map((workGroup) => (
                              <tr key={workGroup.id} className="border-t border-stone-100">
                                <td className="px-4 py-2"><code className="rounded bg-stone-100 px-2 py-1 font-semibold text-stone-800">{workGroup.id}</code></td>
                                <td className="px-4 py-2 text-stone-700">{workGroup.workGroupName}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="px-4 py-3 text-sm text-amber-900">หน่วยบริการนี้ยังไม่มีกลุ่มงานที่เปิดใช้งาน จึงเว้นคอลัมน์ รหัสกลุ่มงาน ว่างได้</p>
                    )}
                  </section>
                )}

                <div className="space-y-1">
                  <label htmlFor={`${titleId}-file`} className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                    ไฟล์ CSV หรือ Excel <span className="text-red-500">*</span>
                  </label>
                  <input
                    id={`${titleId}-file`}
                    data-autofocus={fixedFacilityId === undefined ? undefined : ""}
                    disabled={loading}
                    ref={fileRef}
                    type="file"
                    accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    required
                    onChange={(event) => { setFile(event.target.files?.[0] ?? null); resetCheck(); }}
                    className="w-full text-sm"
                  />
                  <p className="text-xs leading-5" style={{ color: "var(--muted)" }}>
                    ข้อมูลที่ต้องกรอกดูตาราง ข้อมูลที่ต้องกรอก ด้านบน ·
                    หัวคอลัมน์ภาษาไทยตามไฟล์ต้นแบบ (ใช้ไฟล์รหัสภาษาอังกฤษเดิมได้) · เว้นรหัสอ้างอิงในระบบว่าง = เพิ่มรายการใหม่ ·
                    วันที่ใช้ ค.ศ. รูปแบบ YYYY-MM-DD · ราคาไม่ต้องใส่คอมมา ·
                    คำอธิบายครบทุกคอลัมน์อยู่ในชีต “คำอธิบายคอลัมน์” และ “ข้อมูลที่ต้องกรอก” ของไฟล์ Excel ต้นแบบ และในคู่มือด้านล่าง
                  </p>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
                  <a href={withBasePath("/api/export/assets/?template=xlsx")} className="inline-flex items-center gap-1.5" style={{ color: "var(--accent)" }}>
                    <AppIcon name="download" className="h-3.5 w-3.5" /> ไฟล์ Excel ต้นแบบ (มีคำอธิบายคอลัมน์)
                  </a>
                  <a href={withBasePath("/api/export/assets/?template=csv")} className="inline-flex items-center gap-1.5" style={{ color: "var(--accent)" }}>
                    <AppIcon name="download" className="h-3.5 w-3.5" /> ไฟล์ CSV ตัวอย่าง
                  </a>
                  {selectedFacility && (
                    <a href={withBasePath(`/api/export/assets/?facilityId=${selectedFacility.id}`)} className="inline-flex items-center gap-1.5" style={{ color: "var(--accent)" }}>
                      <AppIcon name="download" className="h-3.5 w-3.5" /> ส่งออกข้อมูลเดิมของหน่วยงานนี้ (ใช้แก้ไขแล้วนำเข้ากลับ)
                    </a>
                  )}
                  <Link href="/assets/import-guide" className="inline-flex items-center gap-1.5" style={{ color: "var(--accent)" }}>
                    <AppIcon name="file-text" className="h-3.5 w-3.5" /> อ่านคู่มือและคำอธิบายคอลัมน์ทั้งหมด
                  </Link>
                  <Link href="/assets/add-guide/#csv" className="inline-flex items-center gap-1.5" style={{ color: "var(--accent)" }}>
                    <AppIcon name="file-text" className="h-3.5 w-3.5" /> ขั้นตอนนำเข้าและไฟล์ตัวอย่างแยกตามประเภทครุภัณฑ์
                  </Link>
                </div>

                {check && <CheckReport check={check} />}

                <div className="flex flex-wrap gap-3 pt-2">
                  {!check ? (
                    <button type="submit" disabled={loading} className="primary-action">
                      <AppIcon name={loading ? "refresh" : "clipboard-check"} size={16} className={loading ? "animate-spin motion-reduce:animate-none" : ""} />
                      {loading ? "กำลังตรวจสอบ…" : "1. ตรวจสอบไฟล์"}
                    </button>
                  ) : (
                    <>
                      <button type="button" onClick={handleImport} disabled={loading || check.ready === 0} className="primary-action">
                        <AppIcon name={loading ? "refresh" : "upload"} size={16} className={loading ? "animate-spin motion-reduce:animate-none" : ""} />
                        {loading ? "กำลังนำเข้า…" : `2. นำเข้า ${check.ready.toLocaleString("th-TH")} รายการที่ผ่าน`}
                      </button>
                      <button type="submit" disabled={loading} className="secondary-action">ตรวจใหม่</button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={loading}
                    className="secondary-action"
                  >
                    ยกเลิก
                  </button>
                </div>
                {check && check.problems > 0 && check.ready > 0 && (
                  <p className="text-xs text-amber-800">แถวที่มีปัญหา {check.problems.toLocaleString("th-TH")} รายการจะถูกข้าม แก้ในไฟล์แล้วเลือกไฟล์ใหม่ หรือกดนำเข้าเฉพาะรายการที่ผ่านก่อนก็ได้</p>
                )}
              </form>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm">
                  <p className="font-bold text-green-700">{result.created + result.updated === 0 ? "ยังไม่มีรายการที่นำเข้าสำเร็จ" : result.skipped > 0 ? "นำเข้าสำเร็จบางรายการ กรุณาตรวจสอบแถวที่ข้าม" : "นำเข้าไฟล์เสร็จสิ้น"}</p>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                    <p className="rounded-lg bg-white px-2 py-2 text-green-700">เพิ่มใหม่<br /><strong>{result.created}</strong> รายการ</p>
                    <p className="rounded-lg bg-white px-2 py-2 text-green-700">แก้ไข<br /><strong>{result.updated}</strong> รายการ</p>
                    <p className="rounded-lg bg-white px-2 py-2 text-amber-700">ข้าม<br /><strong>{result.skipped}</strong> รายการ</p>
                  </div>
                </div>
                {(result.unknownColumns?.length ?? 0) > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
                    <p className="font-bold text-amber-900">คอลัมน์ที่ระบบไม่รู้จัก (ข้อมูลในคอลัมน์นี้ไม่ถูกนำเข้า)</p>
                    <p className="mt-1 text-xs text-amber-900">
                      {result.unknownColumns?.join(", ")} — ตรวจการสะกดกับไฟล์ต้นแบบ หรือลบคอลัมน์ที่เพิ่มเองออก
                    </p>
                  </div>
                )}
                {(result.issues?.length ?? 0) > 0 ? (
                  <IssueTable issues={result.issues ?? []} title="แถวที่ข้าม" />
                ) : result.errors.length > 0 && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm">
                    <p className="font-bold text-red-700">แถวที่มีข้อผิดพลาด</p>
                    <ul className="mt-2 space-y-1 text-xs text-red-600">
                      {result.errors.map((item) => <li key={`${item.row}-${item.message}`}>แถว {item.row}: {item.message}</li>)}
                    </ul>
                  </div>
                )}
                <button type="button" onClick={handleClose} className="secondary-action gap-2">
                  <AppIcon name="check" size={16} /> เสร็จสิ้น
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

function IssueTable({ issues, title }: { issues: ImportIssue[]; title: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-red-200">
      <p className="bg-red-50 px-4 py-2 text-sm font-bold text-red-800">{title} ({issues.length.toLocaleString("th-TH")} แถว)</p>
      <div className="max-h-72 overflow-auto bg-white">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-red-50 text-red-900">
            <tr>
              <th className="px-3 py-2 font-semibold">แถว</th>
              <th className="px-3 py-2 font-semibold">ชื่อครุภัณฑ์</th>
              <th className="px-3 py-2 font-semibold">ข้อมูลจำเป็นที่ขาด</th>
              <th className="px-3 py-2 font-semibold">ข้อมูลซ้ำ / ข้อผิดพลาด</th>
            </tr>
          </thead>
          <tbody>
            {issues.map((issue) => (
              <tr key={issue.row} className="border-t border-red-50 align-top">
                <td className="px-3 py-2 tabular-nums">{issue.row}</td>
                <td className="px-3 py-2">{issue.assetName || <span className="text-[var(--muted)]">(ไม่มีชื่อ)</span>}</td>
                <td className="px-3 py-2 text-red-700">{issue.missing.join(", ") || "–"}</td>
                <td className="px-3 py-2 text-red-700">{[...issue.duplicates, ...(issue.error ? [issue.error] : [])].join(" · ") || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CheckReport({ check }: { check: CheckResult }) {
  return (
    <section aria-live="polite" className="space-y-3">
      <div className={`rounded-xl border p-4 text-sm ${check.problems ? "border-amber-200 bg-amber-50" : "border-green-200 bg-green-50"}`}>
        <p className={`font-bold ${check.problems ? "text-amber-900" : "text-green-800"}`}>
          {check.problems ? "ตรวจพบข้อมูลที่ต้องแก้ไข" : "ตรวจสอบแล้ว ไม่พบข้อมูลซ้ำหรือข้อมูลจำเป็นที่ขาด"}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          <p className="rounded-lg bg-white px-2 py-2">ทั้งหมด<br /><strong>{check.total.toLocaleString("th-TH")}</strong> แถว</p>
          <p className="rounded-lg bg-white px-2 py-2 text-green-700">พร้อมนำเข้า<br /><strong>{check.ready.toLocaleString("th-TH")}</strong> แถว</p>
          <p className="rounded-lg bg-white px-2 py-2 text-red-700">มีปัญหา<br /><strong>{check.problems.toLocaleString("th-TH")}</strong> แถว</p>
        </div>
      </div>
      {(check.unknownColumns?.length ?? 0) > 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          คอลัมน์ที่ระบบไม่รู้จัก (จะไม่ถูกนำเข้า): {check.unknownColumns?.join(", ")} — ตรวจการสะกดกับไฟล์ต้นแบบ
        </p>
      )}
      {check.issues.length > 0 && <IssueTable issues={check.issues} title="แถวที่มีปัญหา" />}
    </section>
  );
}
