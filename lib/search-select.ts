/** Pure helpers for the searchable dropdown (app/_components/ui/search-select.tsx). */

export type SearchRow = { value: string; label: string; group?: string; hint?: string };

/** Case-insensitive, ignores spaces and dots: "รพ.สต. บ้าน" → "รพสตบ้าน" */
export const normalizeSearch = (text: string) => text.toLocaleLowerCase("th").replace(/\s+/g, "").replace(/\./g, "");

/**
 * No query: every row, with the empty choice (`emptyLabel`) first.
 * While searching the empty choice is dropped so Enter picks the first real match.
 */
export function filterSearchOptions<T extends SearchRow>(rows: readonly T[], query: string, emptyLabel: string | undefined): (T | SearchRow)[] {
  const q = normalizeSearch(query);
  if (!q) return emptyLabel !== undefined ? [{ value: "", label: emptyLabel, group: "", hint: "" }, ...rows] : [...rows];
  return rows.filter((row) => normalizeSearch(`${row.label}${row.hint ?? ""}${row.group ?? ""}`).includes(q));
}

/** Header text above the first row of each group ("" elsewhere). */
export function groupHeaders(rows: readonly SearchRow[]) {
  return rows.map((row, index) => (row.group && row.group !== rows[index - 1]?.group ? row.group : ""));
}
