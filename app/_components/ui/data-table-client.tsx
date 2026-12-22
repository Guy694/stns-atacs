"use client";

// ตารางข้อมูลมาตรฐาน (แบบ stn-pc-qas): ค้นหา, ตัวกรองรายคอลัมน์, เรียงลำดับ, แบ่งหน้า (เลือกจำนวนต่อหน้า), ส่งออก CSV
// มือถือ (< md) แสดงเป็นการ์ดเมื่อแถวมี `card` พร้อมช่อง "เรียงตาม"
//
// ใช้ได้จาก server page โดยตรง: ทุก prop เป็นข้อมูลธรรมดาหรือ React element (เซลล์เรนเดอร์ไว้แล้วฝั่ง server)
// จึงไม่ต้องส่งฟังก์ชันข้าม server → client
import { useId, useMemo, useState, type ReactNode } from "react";

import { AppIcon } from "@/app/_components/ui/icon";
import { SearchSelect } from "@/app/_components/ui/search-select";
import { TablePagination } from "@/app/_components/ui/data-table";
import { PAGE_SIZE_OPTIONS, filterOptionsFrom, queryRows, tableCsv, type TableCellValue } from "@/lib/data-table";
import { paginate, type SortState } from "@/lib/table-sort";

export type DataTableColumn = {
  id: string;
  header: ReactNode;
  /** ชื่อคอลัมน์แบบข้อความ ใช้ในช่อง "เรียงตาม" บนมือถือ และหัว CSV (ค่าเริ่มต้น = header ถ้าเป็นข้อความ) */
  label?: string;
  align?: "left" | "right" | "center";
  /** เรียงได้เมื่อแถวมีค่า sort[id] (ค่าเริ่มต้น true) */
  sortable?: boolean;
  /** เรียงครั้งแรกจากมากไปน้อย (เช่น จำนวน วันที่ล่าสุด) */
  firstDesc?: boolean;
  className?: string;
};

export type DataTableRow = {
  id: string | number;
  cells: Record<string, ReactNode>;
  /** ข้อความที่ใช้ค้นหา (ชื่อ เลขทะเบียน ฯลฯ) */
  search?: string;
  /** ค่าสำหรับตัวกรองรายคอลัมน์ */
  filter?: Record<string, string | null | undefined>;
  /** ค่าสำหรับเรียงลำดับ (ตัวเลขเรียงแบบตัวเลข ข้อความเรียงตามภาษาไทย ค่าว่างอยู่ท้าย) */
  sort?: Record<string, TableCellValue>;
  /** ค่าในไฟล์ CSV เรียงตาม csvHeaders */
  csv?: TableCellValue[];
  /** การ์ดบนมือถือ */
  card?: ReactNode;
  className?: string;
};

export type DataTableFilter = {
  id: string;
  label: string;
  /** ไม่ระบุ = สร้างจากค่าที่มีในตาราง */
  options?: { value: string; label: string }[];
  /** ตัวเลือกยาว (เช่น หน่วยงาน) ให้พิมพ์ค้นหาได้ */
  searchable?: boolean;
};

const ALIGN = { left: "text-left", right: "text-right", center: "text-center" } as const;

export function DataTable({
  columns,
  rows,
  caption,
  filters = [],
  searchPlaceholder = "ค้นหา…",
  pageSize: initialPageSize = 25,
  initialSort = null,
  csvName,
  csvHeaders,
  emptyText = "ไม่พบข้อมูล",
  toolbar,
  numbered = false,
  bare = false,
  verticalAlign = "middle",
  className = "",
}: {
  columns: DataTableColumn[];
  rows: DataTableRow[];
  /** ชื่อตาราง (อ่านโดยโปรแกรมอ่านหน้าจอ) */
  caption: string;
  filters?: DataTableFilter[];
  searchPlaceholder?: string;
  pageSize?: number;
  initialSort?: SortState | null;
  /** ชื่อไฟล์ CSV (ไม่ต้องใส่ .csv) — แสดงปุ่มส่งออกเมื่อแถวมี csv */
  csvName?: string;
  csvHeaders?: string[];
  emptyText?: ReactNode;
  /** ปุ่มเพิ่มเติมในแถบเครื่องมือ (เช่น เพิ่มรายการ) */
  toolbar?: ReactNode;
  /** คอลัมน์ลำดับที่ต่อเนื่องตามการเรียง/ตัวกรองที่ใช้อยู่ */
  numbered?: boolean;
  /** ไม่มีกรอบ/เงาของตัวเอง ใช้เมื่อตารางอยู่ในกล่อง (panel) ของหน้าอยู่แล้ว */
  bare?: boolean;
  /** แถวที่มีหลายบรรทัด (เช่น IP + ตำแหน่ง) ใช้ "top" */
  verticalAlign?: "middle" | "top";
  className?: string;
}) {
  const id = useId();
  const [search, setSearch] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<SortState | null>(initialSort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [panelOpen, setPanelOpen] = useState(false);

  const filterDefs = useMemo(
    () => filters.map((filter) => ({ ...filter, options: filter.options ?? filterOptionsFrom(rows, filter.id) })),
    [filters, rows],
  );
  const matched = useMemo(() => queryRows(rows, { search, filters: values, sort }), [rows, search, values, sort]);
  const paged = paginate(matched, page, pageSize);
  const hasCards = rows.some((row) => row.card !== undefined);
  const canCsv = Boolean(csvName && csvHeaders && rows.some((row) => row.csv));
  const activeFilters = Object.values(values).filter(Boolean).length;
  const sortableColumns = columns.filter((column) => column.sortable !== false && rows.some((row) => row.sort?.[column.id] !== undefined));
  const isSortable = (column: DataTableColumn) => sortableColumns.includes(column);
  const labelOf = (column: DataTableColumn) => column.label ?? (typeof column.header === "string" ? column.header : column.id);
  const colCount = columns.length + (numbered ? 1 : 0);

  function toggleSort(column: DataTableColumn) {
    setSort((current) =>
      current?.key === column.id
        ? { key: column.id, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key: column.id, dir: column.firstDesc ? "desc" : "asc" },
    );
    setPage(1);
  }

  function setFilter(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  function clearAll() {
    setSearch("");
    setValues({});
    setPage(1);
  }

  function exportCsv() {
    if (!csvHeaders) return;
    const csv = tableCsv(csvHeaders, matched.filter((row) => row.csv).map((row) => row.csv!));
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${csvName}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const hasPanel = filterDefs.length > 0 || canCsv;

  return (
    <div data-data-table className={`${bare ? "" : "glass-panel rounded-2xl"} overflow-hidden ${className}`}>
      {/* แถบเครื่องมือ: ค้นหา + ตัวกรอง + ล้าง + CSV (มือถือพับตัวกรองไว้หลังปุ่มเดียว) */}
      <div className="flex flex-col gap-3 border-b border-[var(--line)] p-3 sm:p-4 lg:flex-row lg:flex-wrap lg:items-end">
        <div className="flex min-w-0 flex-1 gap-2 lg:min-w-64">
          <div className="relative min-w-0 flex-1">
            <label htmlFor={`${id}-search`} className="sr-only">ค้นหาในตาราง</label>
            <AppIcon name="search" size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              id={`${id}-search`}
              type="search"
              value={search}
              placeholder={searchPlaceholder}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
              className="filter-control pl-9 w-full min-h-11 lg:min-h-10"
            />
          </div>
          {hasPanel && (
            <button
              type="button"
              aria-expanded={panelOpen}
              aria-controls={`${id}-panel`}
              onClick={() => setPanelOpen((open) => !open)}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[0.625rem] border border-[var(--line)] bg-white px-3 text-[0.8125rem] font-semibold text-[var(--primary-text)] lg:hidden"
            >
              <AppIcon name="filter" size={16} aria-hidden="true" /> ตัวกรอง
              {activeFilters > 0 && <span className="rounded-full bg-[var(--accent-strong)] px-1.5 text-xs tabular-nums text-white">{activeFilters}</span>}
            </button>
          )}
        </div>

        <div id={`${id}-panel`} className={`${panelOpen ? "flex" : "hidden"} flex-col gap-3 lg:contents`}>
          {filterDefs.map((filter) => (
            <div key={filter.id} className="lg:w-52">
              <label htmlFor={`${id}-${filter.id}`} className="mb-1 block text-xs font-medium text-[var(--muted)]">{filter.label}</label>
              {filter.searchable ? (
                <SearchSelect
                  id={`${id}-${filter.id}`}
                  options={filter.options}
                  value={values[filter.id] ?? ""}
                  emptyLabel="ทั้งหมด"
                  onChange={(value) => setFilter(filter.id, value)}
                />
              ) : (
                <select id={`${id}-${filter.id}`} value={values[filter.id] ?? ""} onChange={(event) => setFilter(filter.id, event.target.value)} className="filter-control w-full min-h-11 lg:min-h-10">
                  <option value="">ทั้งหมด</option>
                  {filter.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              )}
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2">
            {(activeFilters > 0 || search) && (
              <button type="button" onClick={clearAll} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-medium text-[var(--primary-text)] hover:bg-[var(--primary-soft)]">
                <AppIcon name="close" size={16} aria-hidden="true" /> ล้างตัวกรอง
              </button>
            )}
            {canCsv && (
              <button type="button" onClick={exportCsv} className="secondary-action gap-2">
                <AppIcon name="download" size={16} aria-hidden="true" /> ส่งออก CSV
              </button>
            )}
          </div>
        </div>
        {toolbar ? <div className="flex flex-wrap items-center gap-2 lg:ml-auto">{toolbar}</div> : null}
      </div>

      <p className="sr-only" aria-live="polite">พบ {matched.length} รายการ</p>

      {hasCards && sortableColumns.length > 0 && (
        <div className="flex items-center gap-2 border-b border-[var(--line)] px-4 py-2 md:hidden">
          <label htmlFor={`${id}-sort`} className="shrink-0 text-sm text-[var(--muted)]">เรียงตาม</label>
          <select
            id={`${id}-sort`}
            className="filter-control min-h-10 w-full"
            value={sort ? `${sort.key}:${sort.dir}` : ""}
            onChange={(event) => {
              const [key, dir] = event.target.value.split(":");
              setSort(key ? { key, dir: dir === "desc" ? "desc" : "asc" } : null);
              setPage(1);
            }}
          >
            <option value="">ลำดับเดิม</option>
            {sortableColumns.flatMap((column) => [
              <option key={`${column.id}:asc`} value={`${column.id}:asc`}>{labelOf(column)} ↑</option>,
              <option key={`${column.id}:desc`} value={`${column.id}:desc`}>{labelOf(column)} ↓</option>,
            ])}
          </select>
        </div>
      )}

      <div className={`overflow-x-auto ${hasCards ? "hidden md:block" : ""}`}>
        <table className="w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-[var(--line)] bg-[var(--primary-soft)]/50 text-xs text-[var(--primary-text)]">
              {numbered && <th scope="col" className="w-12 whitespace-nowrap px-3 py-2.5 text-right font-semibold">ลำดับ</th>}
              {columns.map((column) => {
                const align = column.align ?? "left";
                const dir = sort?.key === column.id ? sort.dir : null;
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : undefined}
                    className={`whitespace-nowrap px-3 py-2.5 font-semibold ${ALIGN[align]} ${column.className ?? ""}`}
                  >
                    {isSortable(column) ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column)}
                        className={`group inline-flex min-h-8 items-center gap-1 rounded-md hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${align === "right" ? "flex-row-reverse" : ""}`}
                      >
                        <span>{column.header}</span>
                        <AppIcon
                          name={dir ? "chevron-down" : "chevrons-up-down"}
                          size={13}
                          aria-hidden="true"
                          className={`shrink-0 transition ${dir === "asc" ? "rotate-180" : ""} ${dir ? "opacity-100" : "opacity-40 group-hover:opacity-70"}`}
                        />
                        <span className="sr-only">{dir === "asc" ? "(เรียงจากน้อยไปมาก)" : dir === "desc" ? "(เรียงจากมากไปน้อย)" : "(กดเพื่อเรียง)"}</span>
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {paged.rows.length === 0 ? (
              <tr>
                <td colSpan={colCount} className="px-4 py-10 text-center text-[var(--muted)]">{emptyText}</td>
              </tr>
            ) : (
              paged.rows.map((row, index) => (
                <tr key={row.id} className={`transition-colors hover:bg-[var(--primary-soft)]/30 ${row.className ?? ""}`}>
                  {numbered && <td className="px-3 py-2.5 text-right tabular-nums text-[var(--muted)]">{(paged.start + index).toLocaleString("th-TH")}</td>}
                  {columns.map((column) => (
                    <td key={column.id} className={`px-3 py-2.5 ${verticalAlign === "top" ? "align-top" : "align-middle"} ${ALIGN[column.align ?? "left"]} ${column.align === "right" ? "tabular-nums" : ""} ${column.className ?? ""}`}>
                      {row.cells[column.id] ?? null}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {hasCards && (
        <ul className="divide-y divide-[var(--line)] md:hidden">
          {paged.rows.length === 0 ? (
            <li className="px-4 py-10 text-center text-[var(--muted)]">{emptyText}</li>
          ) : (
            paged.rows.map((row) => <li key={row.id} className="px-4 py-3">{row.card}</li>)
          )}
        </ul>
      )}

      <div className="flex flex-col gap-2 border-t border-[var(--line)] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          {paged.total > 0 ? (
            <TablePagination {...paged} onPage={setPage} label={`แบ่งหน้า${caption}`} />
          ) : (
            <p className="px-4 py-2.5 text-xs text-[var(--muted)]">0 รายการ</p>
          )}
        </div>
        <div className="flex items-center gap-2 px-4 pb-2.5 sm:pb-0">
          <label htmlFor={`${id}-size`} className="text-xs text-[var(--muted)]">ต่อหน้า</label>
          <select id={`${id}-size`} value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }} className="filter-control min-h-9 w-24">
            {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size} รายการ</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}
