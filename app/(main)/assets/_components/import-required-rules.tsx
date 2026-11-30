import { IMPORT_REQUIRED_RULES, importHeaderOf } from "@/lib/asset-import-columns";

/** ตารางสรุปข้อมูลที่ต้องกรอกในไฟล์นำเข้า (ใช้ในหน้าต่างนำเข้าและหน้าคู่มือ) */
export function ImportRequiredRules({ compact = false }: { compact?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-rose-200 bg-white">
      <div className="bg-rose-50 px-4 py-2.5">
        <p className="text-sm font-semibold text-rose-950">ข้อมูลที่ต้องกรอก</p>
        {!compact && <p className="text-xs text-rose-900">แถวที่ขาดข้อมูลตามเงื่อนไขนี้จะถูกข้าม พร้อมแจ้งเลขแถวและสาเหตุ คอลัมน์อื่นไม่บังคับ</p>}
      </div>
      <table className="min-w-full text-left text-sm">
        <thead className="border-y border-rose-100 text-xs text-[var(--muted)]">
          <tr><th className="px-4 py-2 font-semibold">เมื่อ</th><th className="px-4 py-2 font-semibold">ต้องกรอกคอลัมน์ (หัวคอลัมน์ในไฟล์)</th>{!compact && <th className="px-4 py-2 font-semibold">ค่าที่ใช้</th>}</tr>
        </thead>
        <tbody>
          {IMPORT_REQUIRED_RULES.map((rule) => (
            <tr key={rule.when} className="border-b border-rose-50 align-top last:border-0">
              <td className="px-4 py-2 font-medium">{rule.when}</td>
              <td className="px-4 py-2">
                {rule.columns.map((column, index) => (
                  <span key={column}>{index > 0 && <span className="text-[var(--muted)]"> หรือ </span>}<span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-800">{importHeaderOf(column)}</span></span>
                ))}
                {compact && <span className="mt-0.5 block text-xs text-[var(--muted)]">{rule.detail}</span>}
              </td>
              {!compact && <td className="px-4 py-2 text-[var(--muted)]">{rule.detail}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
