import Link from "next/link";

import { StaffTourLauncher } from "@/app/_components/staff-tour-launcher";
import { AppIcon } from "@/app/_components/ui/icon";

type StaffGuideTask = {
  id: string;
  title: string;
  description: string;
  steps: readonly string[];
  action: string;
  href: string | null;
};

export function StaffGuide({ title, intro, tasks, showTour }: { title: string; intro: string; tasks: readonly StaffGuideTask[]; showTour?: boolean }) {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-7 pb-10">
      <header className="border-b border-[var(--line)] pb-6">
        <Link href="/manuals" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--primary-text)] hover:underline"><AppIcon name="arrow-left" size={16} /> คู่มือการใช้งานทั้งหมด</Link>
        <h1 className="section-title mt-2 text-balance text-2xl font-semibold sm:text-3xl">{title}</h1>
        <p className="mt-3 max-w-[65ch] text-sm leading-7 text-[var(--muted)]">{intro}</p>
        {showTour && <StaffTourLauncher />}
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="เลือกงาน" className="rounded-xl border border-[var(--line)] bg-[var(--surface-strong)] p-4 lg:sticky lg:top-6">
          <h2 className="px-2 text-sm font-semibold">เลือกงานที่ต้องการทำ</h2>
          <ul className="mt-2 space-y-1">
            {tasks.map((task) => <li key={task.id}><a href={`#${task.id}`} className="block rounded-lg px-2 py-2.5 text-sm leading-6 hover:bg-[var(--primary-soft)]">{task.title}</a></li>)}
          </ul>
        </nav>
        <div className="min-w-0 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--surface-strong)]">
          {tasks.map((task) => (
            <section key={task.id} id={task.id} aria-labelledby={`${task.id}-heading`} className="scroll-mt-24 p-5 sm:p-6">
              <h2 id={`${task.id}-heading`} className="text-lg font-semibold">{task.title}</h2>
              <p className="mt-1 text-sm leading-7 text-[var(--muted)]">{task.description}</p>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-7 marker:font-semibold marker:text-[var(--primary-text)]">
                {task.steps.map((step) => <li key={step} className="pl-1">{step}</li>)}
              </ol>
              {task.href ? (
                <Link href={task.href} className="secondary-action mt-4 inline-flex max-w-full items-center gap-2">{task.action}<AppIcon name="arrow-right" size={16} className="shrink-0" /></Link>
              ) : (
                <p className="mt-4 flex items-start gap-2 text-xs leading-6 text-[var(--muted)]"><AppIcon name="info" size={15} className="mt-1 shrink-0" /> เมนูนี้ไม่พร้อมใช้งานสำหรับบัญชีของคุณ หากจำเป็นต้องใช้ ให้ติดต่อผู้ดูแลระบบ</p>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
