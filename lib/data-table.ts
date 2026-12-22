// ตรรกะของตาราง DataTable (แบบ stn-pc-qas): ค้นหา ตัวกรองรายคอลัมน์ เรียงลำดับ และส่งออก CSV
// ฟังก์ชันล้วน ใช้ได้ทั้ง client component และเทสต์
import { sortRows, type SortState } from "@/lib/table-sort";

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

export type TableCellValue = string | number | null | undefined;

/** ข้อมูลที่ตารางใช้ค้นหา/กรอง/เรียง (แยกจากเนื้อหาที่แสดง) */
export type QueryableRow = {
  search?: string;
  filter?: Record<string, string | null | undefined>;
  sort?: Record<string, TableCellValue>;
};

export type TableQuery = {
  search?: string;
  filters?: Record<string, string | undefined>;
  sort?: SortState | null;
};

function normalize(text: string) {
  return text.toLocaleLowerCase("th").replace(/\s+/g, " ").trim();
}

export function queryRows<T extends QueryableRow>(rows: readonly T[], query: TableQuery): T[] {
  const words = normalize(query.search ?? "").split(" ").filter(Boolean);
  const filters = Object.entries(query.filters ?? {}).filter(([, value]) => value);
  const matched = rows.filter((row) => {
    if (filters.some(([key, value]) => (row.filter?.[key] ?? "") !== value)) return false;
    if (words.length === 0) return true;
    const haystack = normalize(row.search ?? "");
    return words.every((word) => haystack.includes(word));
  });
  if (!query.sort) return matched;
  const key = query.sort.key;
  return sortRows(matched, query.sort, { [key]: (row: T) => row.sort?.[key] ?? null });
}

/** ตัวเลือกของตัวกรองจากค่าที่มีอยู่จริงในตาราง */
export function filterOptionsFrom(rows: readonly QueryableRow[], key: string) {
  const values = new Set<string>();
  for (const row of rows) {
    const value = row.filter?.[key];
    if (value) values.add(value);
  }
  const collator = new Intl.Collator("th", { numeric: true });
  return [...values].sort(collator.compare).map((value) => ({ value, label: value }));
}

/** CSV ภาษาไทยสำหรับ Excel: BOM + CRLF; ค่าที่ขึ้นต้นด้วย = + - @ ใส่ ' นำหน้ากันสูตร */
export function tableCsv(headers: readonly string[], rows: readonly (readonly TableCellValue[])[]) {
  const cell = (value: TableCellValue) => {
    let text = value === null || value === undefined ? "" : String(value);
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + [headers.map(cell).join(","), ...rows.map((row) => row.map(cell).join(","))].join("\r\n");
}
