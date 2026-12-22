"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

import { STAFF_TOUR_START_PARAM, resumeStaffTourIndex, tourPathMatches, tourStorageKey, type StaffTour } from "@/lib/help/staff-tour";
import { AppIcon } from "@/app/_components/ui/icon";
import { tourButtonLabels, tourCardPlacement, tourSpotlight, type TourRect } from "@/lib/help/tour-placement";

const AUDIENCE_LABEL: Record<StaffTour["audience"], string> = {
  provincial: "สำหรับเจ้าหน้าที่ สสจ.",
  district: "สำหรับเจ้าหน้าที่ สสอ.",
  admin: "สำหรับผู้ดูแลระบบ",
  officer: "สำหรับเจ้าหน้าที่หน่วยงาน",
  viewer: "สำหรับผู้ดูข้อมูล",
};


export function StaffTourRunner({ userId, tour }: { userId: number; tour: StaffTour }) {
  const pathname = usePathname();
  const router = useRouter();
  const key = tourStorageKey(userId, tour.audience);
  const [index, setIndex] = useState<number | null>(null);
  const [target, setTarget] = useState<TourRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1440, height: 900 });
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const dismissed = useRef(false);
  const [pending, startNavigation] = useTransition();
  const progressKey = `${key}:in-progress`;
  const heading = useRef<HTMLHeadingElement>(null);
  const step = index === null ? null : tour.steps[index];
  const arrived = Boolean(step && tourPathMatches(pathname, step.href));
  const open = Boolean(step);

  useEffect(() => {
    if (open || dismissed.current || storageUnavailable) return;
    const check = () => {
      // Let the signed-in splash and announcement finish before taking focus.
      if (document.querySelector('[aria-labelledby="announcement-title"], dialog[open]')) return;
      const splash = document.getElementById("atacs-splash");
      if (splash && splash.getClientRects().length && getComputedStyle(splash).visibility !== "hidden" && getComputedStyle(splash).opacity !== "0") return;
      try {
        window.clearInterval(timer);
        const url = new URL(window.location.href);
        if (tourPathMatches(pathname, "/dashboard") && url.searchParams.get(STAFF_TOUR_START_PARAM) === "start") {
          url.searchParams.delete(STAFF_TOUR_START_PARAM);
          window.history.replaceState(null, "", url);
          setIndex(0);
          return;
        }
        let resumed: number | null = null;
        try { resumed = resumeStaffTourIndex(tour.steps, window.sessionStorage.getItem(progressKey), pathname); } catch { /* Optional resume. */ }
        if (resumed !== null) setIndex(resumed);
        else if (tourPathMatches(pathname, "/dashboard") && !window.localStorage.getItem(key)) setIndex(0);
      } catch {
        setStorageUnavailable(true);
      }
    };
    const timer = window.setInterval(check, 400);
    check();
    return () => window.clearInterval(timer);
  }, [key, open, pathname, progressKey, storageUnavailable, tour.steps]);

  useEffect(() => {
    if (!step || !arrived) return;
    try { window.sessionStorage.setItem(progressKey, step.href); } catch { /* The current tour still works. */ }
  }, [arrived, progressKey, step]);

  useEffect(() => {
    if (step) heading.current?.focus({ preventScroll: true });
  }, [step]);

  // ติดตามตำแหน่งเป้าหมายของขั้นนี้ (เนื้อหาหน้าอาจโหลดตามมาหลังเปลี่ยนหน้า) และเลื่อนให้อยู่กลางจอครั้งเดียว
  useEffect(() => {
    let scrolled = false;
    const update = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      const element = step && arrived ? [...document.querySelectorAll<HTMLElement>(`[data-staff-tour="${step.target}"]`)].find((el) => el.getClientRects().length > 0) : null;
      if (!element) {
        setTarget(null);
        return;
      }
      if (!scrolled) {
        scrolled = true;
        element.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
      const rect = element.getBoundingClientRect();
      setTarget({ top: rect.top, left: rect.left, width: rect.width, height: rect.height, bottom: rect.bottom });
    };
    const frame = requestAnimationFrame(update);
    const observer = new MutationObserver(update);
    if (open) observer.observe(document.querySelector("main") ?? document.body, { childList: true, subtree: true });
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [step, arrived, open]);

  function finish() {
    dismissed.current = true;
    try { window.sessionStorage.removeItem(progressKey); } catch { /* Optional resume. */ }
    try { window.localStorage.setItem(key, "seen"); } catch { /* Manual replay remains available. */ }
    setIndex(null);
  }

  function go(next: number) {
    if (pending) return;
    setIndex(next);
    const destination = tour.steps[next].href;
    if (!tourPathMatches(pathname, destination)) startNavigation(() => router.push(destination));
  }

  // Esc ปิดคำแนะนำ (ฟังทั้งหน้า เพราะผู้ใช้อาจกำลังใช้งานหน้าจริงอยู่)
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open], .swal2-container")) return;
      dismissed.current = true;
      try { window.sessionStorage.removeItem(progressKey); } catch { /* Optional resume. */ }
      try { window.localStorage.setItem(key, "seen"); } catch { /* Manual replay remains available. */ }
      setIndex(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, key, progressKey]);

  const last = index === tour.steps.length - 1;
  if (!step || index === null) return null;
  const spot = tourSpotlight(target, viewport.width, viewport.height);
  const card = tourCardPlacement(target, viewport.width, viewport.height);
  const labels = tourButtonLabels(index, tour.steps.length);

  // แบบเดียวกับ stn-pc-qas: พื้นมืดพร้อมช่องไฮไลต์เป้าหมาย + การ์ดใต้/เหนือเป้าหมาย
  // พื้นมืดไม่รับคลิก ผู้ใช้จึงลองใช้งานหน้าจริงได้ระหว่างอ่านคำแนะนำ
  return (
    <div className="pointer-events-none fixed inset-0 z-[60]" aria-live="polite">
      {spot ? (
        <div
          aria-hidden="true"
          data-staff-tour-highlight="true"
          className="fixed rounded-xl ring-2 ring-[var(--brand-green)] transition-[top,left,width,height] duration-200"
          style={{ ...spot, boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.55)" }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-slate-900/55" />
      )}

      <section
        role="dialog"
        aria-labelledby="staff-tour-title"
        className="pointer-events-auto fixed max-h-[70dvh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-white p-4 text-[var(--foreground)] shadow-[0_18px_48px_rgba(15,23,42,0.28)] sm:p-5"
        style={card}
      >
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-text)]">
            <AppIcon name="info" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium tabular-nums text-[var(--muted)]">
              ขั้นที่ {index + 1} จาก {tour.steps.length} · {AUDIENCE_LABEL[tour.audience]}
            </p>
            <h2 ref={heading} tabIndex={-1} id="staff-tour-title" className="mt-0.5 text-base font-semibold text-[var(--primary-text)] focus:outline-none">{step.title}</h2>
          </div>
          <button type="button" onClick={finish} aria-label="ปิดแนะนำการใช้งาน" className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--neutral-bg)] hover:text-[var(--foreground)]">
            <AppIcon name="close" className="h-5 w-5" />
          </button>
        </div>

        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[0.95rem] leading-relaxed">
          {step.instructions.map((instruction) => <li key={instruction}>{instruction}</li>)}
        </ol>
        {!arrived && <p role="status" className="mt-2 text-xs text-[var(--muted)]">{pending ? "กำลังเปิดหน้า…" : "หากหน้านี้เปิดไม่ได้ ยังอ่านขั้นตอนและไปต่อได้"}</p>}

        <div className="mt-3 flex gap-1" aria-hidden="true">
          {tour.steps.map((item, i) => (
            <span key={`${item.href}:${i}`} className={`h-1 flex-1 rounded-full ${i <= index ? "bg-[var(--brand-green)]" : "bg-[var(--neutral-bg)]"}`} />
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2">
          {index === 0 ? (
            <button type="button" onClick={finish} className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-[var(--muted)] transition hover:bg-[var(--neutral-bg)] hover:text-[var(--foreground)]">{labels.secondary}</button>
          ) : (
            <button type="button" onClick={() => go(index - 1)} disabled={pending} className="secondary-action gap-1 disabled:opacity-50">
              <AppIcon name="chevron-left" size={16} /> {labels.secondary}
            </button>
          )}
          <button type="button" onClick={() => last ? finish() : go(index + 1)} disabled={pending} className="primary-action ml-auto gap-1 disabled:opacity-50">
            {labels.primary}{!last && <AppIcon name="chevron-right" size={16} />}
          </button>
        </div>
      </section>
    </div>
  );
}
