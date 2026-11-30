"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";

import { STAFF_TOUR_START_PARAM, resumeStaffTourIndex, tourPathMatches, tourStorageKey, type StaffTour } from "@/lib/help/staff-tour";
import { AppIcon } from "@/app/_components/ui/icon";

const AUDIENCE_LABEL: Record<StaffTour["audience"], string> = {
  provincial: "สำหรับเจ้าหน้าที่ สสจ.",
  district: "สำหรับเจ้าหน้าที่ สสอ.",
  admin: "สำหรับผู้ดูแลระบบ",
  officer: "สำหรับเจ้าหน้าที่หน่วยงาน",
  viewer: "สำหรับผู้ดูข้อมูล",
};

type Highlight = { left: number; top: number; width: number; height: number };

export function StaffTourRunner({ userId, tour }: { userId: number; tour: StaffTour }) {
  const pathname = usePathname();
  const router = useRouter();
  const key = tourStorageKey(userId, tour.audience);
  const [index, setIndex] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const dismissed = useRef(false);
  const panelRef = useRef<HTMLElement>(null);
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

  useEffect(() => {
    const update = () => {
      const target = step && arrived ? [...document.querySelectorAll<HTMLElement>(`[data-staff-tour="${step.target}"]`)].find((el) => el.getClientRects().length > 0) : null;
      const rect = target?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (!rect || !panel || rect.top < 4 || rect.bottom + 8 > panel.top || rect.left < 4 || rect.right > window.innerWidth - 4) {
        setHighlight(null);
        return;
      }
      setHighlight({ left: rect.left - 4, top: rect.top - 4, width: rect.width + 8, height: rect.height + 8 });
    };
    const frame = requestAnimationFrame(update);
    // Route content can stream in after pathname updates.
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

  const last = index === tour.steps.length - 1;
  return (
    <aside
      hidden={!open}
      ref={panelRef}
      aria-labelledby="staff-tour-title"
      onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finish(); } }}
      className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-md overflow-visible rounded-xl border border-[var(--line)] bg-white p-0 text-[var(--foreground)] shadow-[0_12px_36px_#10294340] sm:left-auto sm:right-6 sm:w-[28rem]"
    >
      {step && index !== null && (
        <>
          {arrived && highlight && <span aria-hidden="true" data-staff-tour-highlight="true" className="pointer-events-none fixed rounded-lg border-2 border-[var(--primary)] bg-white/10 ring-2 ring-white" style={highlight} />}
          <div className="max-h-[50dvh] overflow-y-auto p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[var(--primary-text)]">
              <span>แนะนำการใช้งาน{AUDIENCE_LABEL[tour.audience]}</span>
              <span className="shrink-0 tabular-nums">{index + 1} / {tour.steps.length}</span>
            </div>
            <h2 ref={heading} tabIndex={-1} id="staff-tour-title" className="mt-2 text-lg font-semibold focus:outline-none">{step.title}</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-[var(--muted)]">
              {step.instructions.map((instruction) => <li key={instruction}>{instruction}</li>)}
            </ol>
            {!arrived && <p role="status" className="mt-2 text-xs text-[var(--muted)]">{pending ? "กำลังเปิดหน้า…" : "หากหน้านี้เปิดไม่ได้ ยังอ่านขั้นตอนและไปต่อได้"}</p>}
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--line)] pt-3">
              <button type="button" onClick={finish} className="secondary-action mr-auto">ข้าม</button>
              {index > 0 && <button type="button" onClick={() => go(index - 1)} disabled={pending} className="secondary-action disabled:opacity-50">ย้อนกลับ</button>}
              <button type="button" onClick={() => last ? finish() : go(index + 1)} disabled={pending} className="primary-action gap-2 disabled:opacity-50">
                {last ? "เสร็จสิ้น" : "ถัดไป"}<AppIcon name={last ? "check" : "arrow-right"} size={16} />
              </button>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
