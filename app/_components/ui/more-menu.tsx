"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { AppIcon, type IconName } from "@/app/_components/ui/icon";

export type MoreMenuItem = { href: string; label: string; icon: IconName; title?: string };

/** ปุ่ม "⋯ เพิ่มเติม" รวมลิงก์ที่ใช้ไม่บ่อย เพื่อให้หัวหน้าเหลือเฉพาะปุ่มหลัก */
export function MoreMenu({ items, label = "เพิ่มเติม" }: { items: MoreMenuItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (items.length === 0) return null;
  return (
    <div ref={rootRef} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="secondary-action gap-2 whitespace-nowrap">
        <span aria-hidden="true" className="text-base leading-none">⋯</span> {label}
        <AppIcon name="chevron-down" className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-60 rounded-xl border border-[var(--line)] bg-white p-1.5 shadow-xl">
          {items.map((item) => (
            <Link
              key={item.href}
              role="menuitem"
              href={item.href}
              title={item.title}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-[var(--foreground)] transition-colors hover:bg-[var(--primary-soft)]"
            >
              <AppIcon name={item.icon} className="h-4 w-4 text-[var(--primary-text)]" /> {item.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
