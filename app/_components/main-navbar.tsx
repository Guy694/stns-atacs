import Image from "next/image";

import { LogoutConfirmForm } from "@/app/_components/logout-confirm-form";
import { NavbarHeading, UserMenu } from "@/app/_components/navbar-parts";
import type { NavItem } from "@/app/_components/nav-items";
import { MobileMenuButton } from "@/app/_components/sidebar";
import { AppIcon } from "@/app/_components/ui/icon";
import { withBasePath } from "@/lib/base-path";
import { APP_NAME, roleLabel } from "@/lib/app-brand";

type MainNavbarProps = {
  user: {
    fullName: string;
    role: "admin" | "officer" | "viewer";
  };
  /** เมนูที่ผู้ใช้เห็น ใช้หาชื่อหน้าปัจจุบันบนแถบบน */
  navItems: NavItem[];
};

export function MainNavbar({ user, navItems }: MainNavbarProps) {
  return (
    // แถบบนสีน้ำเงินติดหัวจอทุกขนาด สูงเท่าส่วนหัวของ sidebar (76px บนจอใหญ่) จึงต่อกันเป็นกรอบเดียว
    <header className="sticky top-0 z-30 border-b border-[var(--nav-line)] bg-[var(--nav-bg)] pt-[env(safe-area-inset-top)] text-white shadow-[0_2px_8px_rgba(8,58,99,0.18)]">
      <div className="flex min-h-[3.75rem] items-center justify-between gap-2 px-3 py-1.5 sm:gap-3 sm:px-6 lg:h-[76px] lg:px-8 lg:py-0">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <MobileMenuButton />
          {/* โลโก้อยู่ใน sidebar แล้วบนจอใหญ่ จึงแสดงเฉพาะจอเล็กที่ sidebar ถูกซ่อน */}
          <Image
            src={withBasePath("/logo.png")}
            alt="ATACS Logo"
            width={42}
            height={42}
            className="hidden h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-1 min-[400px]:block lg:hidden"
            priority
          />
          <NavbarHeading items={navItems} fallback={APP_NAME} />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <div className="flex items-center gap-1.5">
            <UserMenu fullName={user.fullName} roleText={roleLabel(user.role)} showPublicLink={user.role !== "officer"} />
            <LogoutConfirmForm
              buttonClassName="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-white transition-colors duration-200 hover:bg-[var(--state-danger-bg)] hover:text-[var(--state-danger-fg)]"
              ariaLabel="ออกจากระบบ"
              title="ออกจากระบบ"
              buttonContent={
                <AppIcon name="logout" className="h-[18px] w-[18px]" />
              }
            />
          </div>
        </div>
      </div>
    </header>
  );
}
