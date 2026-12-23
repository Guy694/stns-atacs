import Link from "next/link";
import type { ReactNode } from "react";

import { AppIcon, type IconName } from "@/app/_components/ui/icon";

export type EmptyHintAction = { href: string; label: string; icon?: IconName; primary?: boolean };

/**
 * สถานะว่างแบบเล็ก (ใช้ในตาราง / กล่องรายการ): บอกว่าทำไมว่าง และทำอะไรต่อได้
 * ส่งเฉพาะปุ่มที่ผู้ใช้มีสิทธิ์ใช้จริง — ถ้าไม่แน่ใจ ให้ส่งแค่คำอธิบาย
 */
export function EmptyHint({
  icon = "info",
  title,
  description,
  actions = [],
  className = "",
}: {
  icon?: IconName;
  title: ReactNode;
  description?: ReactNode;
  actions?: readonly EmptyHintAction[];
  className?: string;
}) {
  return (
    <div className={`mx-auto flex max-w-lg flex-col items-center gap-1.5 text-center text-sm text-[var(--muted)] ${className}`}>
      <AppIcon name={icon} aria-hidden="true" className="h-7 w-7 text-[var(--primary)]" />
      <p className="font-medium text-[var(--foreground)]">{title}</p>
      {description ? <p className="text-xs leading-relaxed sm:text-sm">{description}</p> : null}
      {actions.length > 0 && (
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {actions.map((action) => (
            <Link key={action.href + action.label} href={action.href} className={`${action.primary ? "primary-action" : "secondary-action"} action-sm gap-1.5`}>
              {action.icon ? <AppIcon name={action.icon} aria-hidden="true" className="h-4 w-4" /> : null}
              {action.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
