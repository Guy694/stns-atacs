import Link from "next/link";

import { segmentWidths } from "@/lib/agent-monitor-overview";

export type Segment = {
  key: string;
  label: string;
  count: number;
  color: string;
  /** Clicking the legend item filters the device table. */
  href?: string;
  active?: boolean;
  /** Short note after the label, e.g. "หมดการสนับสนุน". */
  note?: string;
};

const numberFormat = new Intl.NumberFormat("th-TH");

/**
 * One 100% stacked bar with a legend underneath. Replaces a donut per metric: same information in one line,
 * easy to compare row to row. Every count is also printed in the legend (colour is never the only cue).
 */
export function SegmentBar({
  title,
  caption,
  segments,
  size = "md",
  unit = "เครื่อง",
}: {
  title?: string;
  caption?: string;
  segments: Segment[];
  size?: "md" | "lg";
  unit?: string;
}) {
  const visible = segments.filter((segment) => segment.count > 0);
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);
  const widths = segmentWidths(visible.map((segment) => segment.count));
  const label = visible.map((segment) => `${segment.label} ${numberFormat.format(segment.count)} ${unit}`).join(", ");

  return (
    <div className="min-w-0">
      {(title || caption) && (
        <div className="mb-2 flex items-baseline justify-between gap-3">
          {title && <h3 className="text-sm font-semibold text-[var(--foreground)]">{title}</h3>}
          {caption && <span className="shrink-0 text-xs tabular-nums text-[var(--muted)]">{caption}</span>}
        </div>
      )}
      <div
        role="img"
        aria-label={total ? label : "ยังไม่มีข้อมูล"}
        className={`flex w-full gap-[2px] overflow-hidden rounded-full bg-slate-100 ${size === "lg" ? "h-3.5" : "h-2.5"}`}
      >
        {visible.map((segment, index) => (
          <span
            key={segment.key}
            className={`h-full first:rounded-l-full last:rounded-r-full transition-opacity ${visible.some((s) => s.active) && !segment.active ? "opacity-40" : ""}`}
            style={{ width: `${widths[index]}%`, background: segment.color }}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-1 gap-y-1">
        {segments
          .filter((segment) => segment.count > 0 || segment.active)
          .map((segment) => {
            const percent = total ? Math.round((segment.count / total) * 100) : 0;
            const body = (
              <>
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: segment.color }} />
                <span className="truncate">{segment.label}</span>
                {segment.note && <span className="text-[var(--state-warning-fg)]">· {segment.note}</span>}
                <span className="font-semibold tabular-nums text-[var(--foreground)]">{numberFormat.format(segment.count)}</span>
                <span className="tabular-nums text-[var(--muted)]">{percent}%</span>
              </>
            );
            const base = "inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-md px-1.5 text-xs text-[var(--muted)]";
            return (
              <li key={segment.key} className="min-w-0">
                {segment.href ? (
                  <Link
                    href={segment.href}
                    aria-current={segment.active ? "true" : undefined}
                    className={`${base} transition-colors hover:bg-[var(--primary-soft)] hover:text-[var(--primary-text)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--primary)] ${
                      segment.active ? "bg-[var(--primary-soft)] text-[var(--primary-text)] ring-1 ring-[var(--primary-soft-strong)]" : ""
                    }`}
                  >
                    {body}
                  </Link>
                ) : (
                  <span className={base}>{body}</span>
                )}
              </li>
            );
          })}
      </ul>
    </div>
  );
}
