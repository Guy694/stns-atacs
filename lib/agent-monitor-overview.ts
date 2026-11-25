/** Pure helpers for the computer-health overview (app/(main)/agent-monitor). */

type Severity = "critical" | "warning" | "info";

export type HealthMix = { critical: number; warning: number; info: number; ok: number; total: number };

/** Each machine counted once, by its worst problem; no problem = ok. */
export function healthMix(rows: readonly { worst: Severity | null }[]): HealthMix {
  const mix: HealthMix = { critical: 0, warning: 0, info: 0, ok: 0, total: rows.length };
  for (const row of rows) mix[row.worst ?? "ok"] += 1;
  return mix;
}

const MIN_VISIBLE = 2;

/** Percent width of each stacked-bar segment: sums to 100, and a non-zero count is never thinner than 2%. */
export function segmentWidths(counts: readonly number[]): number[] {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) return counts.map(() => 0);
  const raw = counts.map((count) => (count / total) * 100);
  const small = raw.map((width, index) => counts[index] > 0 && width < MIN_VISIBLE);
  const reserved = small.filter(Boolean).length * MIN_VISIBLE;
  const restTotal = raw.reduce((sum, width, index) => sum + (small[index] ? 0 : width), 0);
  return raw.map((width, index) => {
    if (counts[index] === 0) return 0;
    if (small[index]) return MIN_VISIBLE;
    return Math.round((width / restTotal) * (100 - reserved) * 100) / 100;
  });
}

/** The one sentence at the top of the page: the most urgent state first. */
export function healthHeadline(mix: HealthMix): { tone: "danger" | "warning" | "success" | "neutral"; count: number; text: string } {
  if (mix.critical > 0) return { tone: "danger", count: mix.critical, text: "เครื่องมีปัญหาวิกฤต" };
  if (mix.warning > 0) return { tone: "warning", count: mix.warning, text: "เครื่องควรแก้ไข" };
  if (mix.total > 0) return { tone: "success", count: mix.total, text: "เครื่องไม่มีปัญหาเร่งด่วน" };
  return { tone: "neutral", count: 0, text: "เครื่อง" };
}
