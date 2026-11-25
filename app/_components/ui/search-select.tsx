"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";

import { AppIcon } from "@/app/_components/ui/icon";
import { filterSearchOptions, groupHeaders, type SearchRow } from "@/lib/search-select";

/**
 * Searchable dropdown (combobox): a dropdown you can also type into to filter.
 * Base of FacilitySelect (หน่วยงาน) and WorkGroupSelect (กลุ่มงาน) so every picker looks and behaves the same.
 *
 * Works three ways:
 * - inside a <form>: pass `name`, the value is submitted through a hidden input;
 * - controlled: pass `value` + `onChange`;
 * - filter bars: `onChange` to navigate, or `autoSubmit` to submit the parent form.
 *
 * The list is position:fixed, so it is not clipped by scrolling tables or modals, and opens upwards near the bottom.
 */
export type SearchSelectProps = {
  options: readonly SearchRow[];
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Text of the empty choice, e.g. "ทุกกลุ่มงาน". Omit to force a choice. */
  emptyLabel?: string;
  placeholder?: string;
  /** Shown when nothing matches, e.g. "ไม่พบกลุ่มงาน". */
  noMatchText?: string;
  required?: boolean;
  disabled?: boolean;
  autoSubmit?: boolean;
  className?: string;
  /** Class of the visible input (default: the app's filter-control). */
  inputClassName?: string;
  title?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
};

const LIST_MAX_HEIGHT = 288; // max-h-72

export function SearchSelect({
  options: rows,
  name,
  id,
  value,
  defaultValue = "",
  onChange,
  emptyLabel,
  placeholder = "พิมพ์ค้นหา…",
  noMatchText = "ไม่พบรายการที่ตรงกับ",
  required,
  disabled,
  autoSubmit,
  className = "",
  inputClassName = "filter-control w-full truncate",
  title,
  ...aria
}: SearchSelectProps) {
  const autoId = useId();
  const inputId = id ?? `${autoId}-input`;
  const listId = `${autoId}-list`;
  const [inner, setInner] = useState(defaultValue);
  const selected = value ?? inner;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [listStyle, setListStyle] = useState<CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const options = useMemo(() => filterSearchOptions(rows, query, emptyLabel), [rows, query, emptyLabel]);
  const headers = useMemo(() => groupHeaders(options), [options]);
  const selectedRow = rows.find((row) => row.value === selected);
  const selectedLabel = selected === "" ? (emptyLabel ?? "") : (selectedRow?.label ?? "");

  const place = useCallback(() => {
    const rect = fieldRef.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom;
    const up = below < Math.min(LIST_MAX_HEIGHT, 200) && rect.top > below;
    const width = Math.max(rect.width, 256);
    const left = Math.min(rect.left, window.innerWidth - width - 8);
    setListStyle({
      position: "fixed",
      left: Math.max(8, left),
      width,
      maxHeight: Math.min(LIST_MAX_HEIGHT, (up ? rect.top : below) - 12),
      ...(up ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function choose(next: string) {
    setOpen(false);
    setQuery("");
    if (value === undefined) setInner(next);
    if (hiddenRef.current) hiddenRef.current.value = next;
    if (next !== selected) {
      onChange?.(next);
      if (autoSubmit) queueMicrotask(() => hiddenRef.current?.form?.requestSubmit());
    }
  }

  function openList() {
    if (disabled) return;
    setOpen(true);
    const index = options.findIndex((row) => row.value === selected);
    setActive(index >= 0 ? index : 0);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) return openList();
      setActive((index) => Math.min(index + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      if (open && options[active]) {
        event.preventDefault();
        choose(options[active].value);
      }
    } else if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        setQuery("");
      }
    } else if (event.key === "Tab") {
      setOpen(false);
      setQuery("");
    }
  }

  return (
    <div ref={rootRef} className={`relative min-w-0 ${className}`}>
      {name && <input ref={hiddenRef} type="hidden" name={name} value={selected} />}
      <div ref={fieldRef} className="relative">
        <AppIcon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
          aria-label={aria["aria-label"]}
          aria-describedby={aria["aria-describedby"]}
          title={title ?? (selectedLabel || undefined)}
          autoComplete="off"
          disabled={disabled}
          required={required && !selected}
          placeholder={open ? placeholder : selectedLabel || placeholder}
          value={open ? query : selectedLabel}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            if (!open) setOpen(true);
          }}
          onFocus={openList}
          onClick={openList}
          onKeyDown={onKeyDown}
          className={inputClassName}
          // Inline padding wins over .filter-control (unlayered) and keeps room for the two icons.
          style={{ paddingLeft: "2.25rem", paddingRight: "2.25rem" }}
        />
        <AppIcon name="chevrons-up-down" size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
      </div>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          style={listStyle}
          className="z-[100] overflow-y-auto rounded-xl border border-black/10 bg-white p-1 text-sm text-[var(--foreground)] shadow-[0_12px_32px_-12px_rgba(24,50,74,0.35)]"
        >
          {options.length === 0 && (
            <li className="px-3 py-2.5 text-[var(--muted)]">
              {noMatchText} “{query}”
            </li>
          )}
          {options.map((row, index) => {
            const header = headers[index];
            const isSelected = row.value === selected;
            return (
              <li key={row.value || "__empty"} role="presentation">
                {header && <div className="px-3 pb-1 pt-2.5 text-[11px] font-semibold text-[var(--muted)]">{header}</div>}
                <div
                  id={`${listId}-${index}`}
                  role="option"
                  data-index={index}
                  aria-selected={isSelected}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => choose(row.value)}
                  onPointerEnter={() => setActive(index)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 ${
                    index === active ? "bg-[var(--primary-soft)] text-[var(--primary-text)]" : ""
                  } ${isSelected ? "font-semibold" : ""} ${row.value === "" ? "text-[var(--muted)]" : ""}`}
                >
                  <span className="min-w-0 truncate">{row.label}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-[var(--muted)]">
                    {row.hint && <span>{row.hint}</span>}
                    {isSelected && <AppIcon name="check" size={15} className="text-[var(--primary)]" />}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
