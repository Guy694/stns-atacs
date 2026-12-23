import { redirect } from "next/navigation";

import { pickNavUser } from "@/lib/privacy";
import { AppFooter } from "@/app/_components/app-footer";
import { buildNavItems } from "@/app/_components/nav-items";
import { MainNavbar } from "@/app/_components/main-navbar";
import { MobileBottomNav } from "@/app/_components/mobile-bottom-nav";
import { RouteGate } from "@/app/_components/route-gate";
import { Toaster } from "@/app/_components/ui/toast";
import { Sidebar } from "@/app/_components/sidebar";
import { IdleLogoutGuard } from "@/app/_components/idle-logout-guard";
import { AnnouncementPopup } from "@/app/_components/announcement-popup";
import { MaintenanceBanner } from "@/app/_components/maintenance-banner";
import { SchemaWarningBanner } from "@/app/_components/schema-warning-banner";
import { SplashScreen } from "@/app/_components/splash-screen";
import { SPLASH_SEEN_SCRIPT } from "@/lib/splash";
import { getAnnouncement } from "@/lib/announcement";
import { ANNOUNCEMENT_IMAGE_URL_PREFIX, isAnnouncementVisible } from "@/lib/announcement-shared";
import { withBasePath } from "@/lib/base-path";
import { getMenuVisibility } from "@/lib/app-settings";
import { getCurrentUser } from "@/lib/auth";
import { canBypassMaintenance, isMaintenanceEnabled } from "@/lib/maintenance";
import { StaffTourRunner } from "@/app/_components/staff-tour";
import { staffTour } from "@/lib/help/staff-tour";
import { getGuideFacility } from "@/lib/provincial-staff-guide";
import { selectRows } from "@/lib/mysql";
import { listGrantedPermissions } from "@/lib/role-permissions";
import type { RowDataPacket } from "mysql2/promise";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // ปิดปรับปรุงระบบ: ผู้ใช้ทั่วไปออกไปหน้าแจ้งสถานะ ผู้ดูแลระบบยังทำงานต่อได้
  if (!canBypassMaintenance(user) && (await isMaintenanceEnabled())) redirect("/maintenance");
  const [initialGrantedPermissions, menuVisibility, announcement, facility] = await Promise.all([
    listGrantedPermissions(user.role),
    getMenuVisibility(),
    getAnnouncement(),
    user.role === "viewer" ? null : getGuideFacility(user.facilityId),
  ]);
  // S3: ส่งให้ client เฉพาะช่องที่เมนูใช้ (เดิม { ...user } ติดเลขบัตร ThaiD และอีเมลไปทุกหน้า)
  const navUser = pickNavUser(user, facility?.typecode);
  let grantedPermissions = initialGrantedPermissions;
  let pendingRegistrationCount = 0;

  if (user.role === "officer" && grantedPermissions.includes("work-groups.manage")) {
    if (!facility?.requiresWorkGroup) {
      grantedPermissions = grantedPermissions.filter((permission) => permission !== "work-groups.manage");
    }
  }

  if (grantedPermissions.includes("users.manage")) {
    try {
      const rows = await selectRows<RowDataPacket & { total: number }>(
        "SELECT COUNT(*) AS total FROM users WHERE is_active = 0 AND last_login_at IS NULL"
      );
      pendingRegistrationCount = Number(rows[0]?.total ?? 0);
    } catch {
      pendingRegistrationCount = 0;
    }
  }

  const tour = staffTour({ user: navUser, grantedPermissions, menuVisibility });

  return (
    <div className="app-shell flex min-h-screen bg-[var(--background)]">
      <SplashScreen />
      {/* Must follow the splash: hides it before first paint when this session has already seen it. */}
      <script dangerouslySetInnerHTML={{ __html: SPLASH_SEEN_SCRIPT }} />
      <IdleLogoutGuard />
      {isAnnouncementVisible(announcement) && (
        <AnnouncementPopup
          revision={announcement.revision}
          title={announcement.title}
          version={announcement.version}
          message={announcement.message}
          imageUrl={announcement.imageName ? withBasePath(`${ANNOUNCEMENT_IMAGE_URL_PREFIX}${announcement.imageName}`) : ""}
        />
      )}
      <Sidebar
        user={navUser}
        grantedPermissions={grantedPermissions}
        pendingRegistrationCount={pendingRegistrationCount}
        menuVisibility={menuVisibility}
      />
      {/* Bottom padding on phones keeps content and footer clear of the fixed bottom navigation bar. */}
      <div className="min-w-0 flex min-h-screen flex-1 flex-col overflow-x-hidden pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <MainNavbar user={user} navItems={buildNavItems({ user: navUser, grantedPermissions, menuVisibility })} />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <MaintenanceBanner canManage={user.role === "admin"} />
          {/* Migration warning only where admins act on it, not on every page. */}
          <RouteGate paths={["/dashboard", "/admin/settings"]}>
            <SchemaWarningBanner canManageSystem={user.role === "admin"} />
          </RouteGate>
          {children}
        </main>
        <AppFooter />
      </div>
      <MobileBottomNav user={navUser} grantedPermissions={grantedPermissions} menuVisibility={menuVisibility} />
      {tour && <StaffTourRunner key={`${user.id}:${tour.audience}`} userId={user.id} tour={tour} />}
      <Toaster />
    </div>
  );
}
