"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { pageHeading, type NavItem } from "@/app/_components/nav-items";
import { AppIcon } from "@/app/_components/ui/icon";
import { withBasePath } from "@/lib/base-path";
import { STAFF_TOUR_START_PARAM } from "@/lib/help/staff-tour";

/** U1: แถบบนบอก "กลุ่ม › ชื่อหน้า" ของหน้าปัจจุบัน แทนชื่อระบบที่ซ้ำกับเมนูซ้าย */
export function NavbarHeading({ items, fallback }: { items: NavItem[]; fallback: string }) {
  const pathname = usePathname();
  const heading = pageHeading(items, pathname);
  return (
    <div className="min-w-0" data-navbar-heading>
      <p className="truncate text-[11px] font-semibold text-[var(--nav-muted)]">{heading?.section || "ATACS"}</p>
      <p className="truncate text-sm font-semibold text-white sm:text-base">{heading?.title ?? fallback}</p>
    </div>
  );
}

/** U2: ลิงก์ที่ไม่ใช่งานประจำ (โปรไฟล์ แนะนำการใช้งาน หน้าสาธารณะ) รวมในเมนูผู้ใช้ */
export function UserMenu({ fullName, roleText, showPublicLink }: { fullName: string; roleText: string; showPublicLink: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);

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

  const item = "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-[var(--foreground)] transition-colors hover:bg-[var(--primary-soft)]";
  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`เมนูผู้ใช้ ${fullName}`}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full text-xs text-white transition-colors hover:bg-white/15 sm:bg-[var(--nav-hover)] sm:py-1.5 sm:pl-3 sm:pr-1.5"
      >
        <span className="hidden max-w-48 truncate font-semibold sm:inline">{fullName}</span>
        <span className="hidden rounded-full bg-[var(--brand-green)] px-2 py-0.5 font-medium sm:inline">{roleText}</span>
        <AppIcon name="user" className="h-[18px] w-[18px] sm:hidden" />
        <AppIcon name="chevron-down" className={`hidden h-4 w-4 transition-transform sm:inline ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-[var(--line)] bg-white p-1.5 text-left shadow-xl">
          <div className="border-b border-[var(--line)] px-3 pb-2 pt-1.5 sm:hidden">
            <p className="truncate text-sm font-semibold text-[var(--foreground)]">{fullName}</p>
            <p className="text-xs text-[var(--muted)]">{roleText}</p>
          </div>
          <Link role="menuitem" href="/profile" onClick={close} className={item}>
            <AppIcon name="user" className="h-4 w-4 text-[var(--primary-text)]" /> โปรไฟล์ของฉัน
          </Link>
          {/* เต็มหน้าแทน Link: Popup เริ่มที่ภาพรวมแม้กดจากหน้าภาพรวมเอง */}
          <a role="menuitem" href={withBasePath(`/dashboard/?${STAFF_TOUR_START_PARAM}=start`)} className={item}>
            <AppIcon name="info" className="h-4 w-4 text-[var(--primary-text)]" /> แนะนำการใช้งาน
          </a>
          {showPublicLink ? (
            <Link role="menuitem" href="/public" onClick={close} className={item}>
              <AppIcon name="globe" className="h-4 w-4 text-[var(--primary-text)]" /> หน้าข้อมูลสาธารณะ
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
