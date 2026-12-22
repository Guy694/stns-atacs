import type { IconName } from "@/app/_components/ui/icon";
import { APP_MENU_GROUPS, APP_MENU_ITEMS, type AppMenuGroupKey } from "@/lib/menu";

/**
 * Menu rules shared by the sidebar (desktop + mobile drawer) and the mobile bottom bar,
 * so both always show the same set of destinations for a user.
 */
export type NavUser = {
  fullName: string;
  role: "admin" | "officer" | "viewer";
  facilityId?: number | null;
  facilityTypecode?: string | null;
  managedAssetFacilityIds?: number[];
};

export type NavItem = {
  key: string;
  href: string;
  label: string;
  icon: IconName;
  group: AppMenuGroupKey;
  adminOnly?: boolean;
  officerOnly?: boolean;
  hideForViewer?: boolean;
  permissionKey?: string;
  exact?: boolean;
};

export type NavContext = {
  user: NavUser;
  grantedPermissions: string[];
  menuVisibility: Record<string, boolean>;
};

function officerAssetsItem(user: NavUser): NavItem {
  const managed = user.managedAssetFacilityIds ?? [];
  const managesMany = managed.length > 1;
  // Officers with exactly one managed facility but no home facility still land on that facility.
  const singleFacilityId = user.facilityId ?? (managed.length === 1 ? managed[0] : null);
  return {
    key: "officer-assets",
    href: managesMany ? "/facilities" : singleFacilityId ? `/facilities/${singleFacilityId}` : "/profile",
    label: managesMany ? "หน่วยงานในความดูแล" : "รายการทรัพย์สิน",
    icon: "package",
    group: "overview",
  };
}

export function matchesStaffGuideAudience(user: Pick<NavUser, "role" | "facilityId" | "facilityTypecode">, audience: "provincial" | "district") {
  const typecode = user.facilityTypecode?.trim() ?? "";
  return (user.role === "officer" || user.role === "admin") &&
    Number.isSafeInteger(user.facilityId) && (user.facilityId ?? 0) > 0 &&
    (audience === "provincial" ? /^สสจ\.?$/.test(typecode) : /^สสอ\.?$/.test(typecode));
}

export function isProvincialStaff(user: Pick<NavUser, "role" | "facilityId" | "facilityTypecode">) {
  return matchesStaffGuideAudience(user, "provincial");
}

export function buildNavItems({ user, grantedPermissions, menuVisibility }: NavContext): NavItem[] {
  return APP_MENU_ITEMS.flatMap((item): NavItem[] => {
    if (!menuVisibility[item.key]) return [];
    if (item.staffGuideAudience && !matchesStaffGuideAudience(user, item.staffGuideAudience)) return [];
    // Officers see their facility register in place of the province-wide list; it follows the same "assets" toggle.
    if (user.role === "officer" && item.key === "assets") return [officerAssetsItem(user)];
    if (item.adminOnly && user.role !== "admin") return [];
    if (item.officerOnly && user.role !== "officer") return [];
    if (item.hideForViewer && user.role === "viewer") return [];
    if (item.permissionKey && !grantedPermissions.includes(item.permissionKey)) return [];
    return [item];
  });
}

function trimTrailingSlash(path: string) {
  return path.length > 1 ? path.replace(/\/+$/, "") || "/" : path;
}

/** True when `pathname` is `base` or below it, ignoring trailing slashes (next.config uses trailingSlash: true). */
export function pathMatches(pathname: string, base: string, exact = false) {
  const current = trimTrailingSlash(pathname);
  const target = trimTrailingSlash(base);
  if (current === target) return true;
  if (exact) return false;
  return current.startsWith(target === "/" ? "/" : `${target}/`);
}

function matchesPath(item: NavItem, pathname: string) {
  return pathMatches(pathname, item.href, item.exact);
}

/** Only the most specific matching item is active (/admin/settings/work-groups must not also light up /admin/settings). */
export function activeHrefFor(items: NavItem[], pathname: string) {
  return items.filter((item) => matchesPath(item, pathname)).sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}

/** หน้าที่ไม่อยู่ในเมนูซ้าย แต่ควรมีชื่อบนแถบบน */
const EXTRA_HEADINGS: Array<{ href: string; section: string; title: string }> = [
  { href: "/profile", section: "บัญชีของฉัน", title: "โปรไฟล์ของฉัน" },
  { href: "/facilities", section: "เมนูหลัก", title: "หน่วยงาน" },
  { href: "/public", section: "ข้อมูลสาธารณะ", title: "หน้าข้อมูลสาธารณะ" },
];

/** หัวแถบบน: "กลุ่มเมนู › ชื่อหน้า" จากเมนูที่ตรงที่สุด (null เมื่อไม่รู้จักหน้า) */
export function pageHeading(items: NavItem[], pathname: string): { section: string; title: string } | null {
  const href = activeHrefFor(items, pathname);
  const item = href ? items.find((candidate) => candidate.href === href) : undefined;
  if (item) return { section: APP_MENU_GROUPS.find((group) => group.key === item.group)?.label ?? "", title: item.label };
  const extra = EXTRA_HEADINGS.find((entry) => pathMatches(pathname, entry.href));
  return extra ? { section: extra.section, title: extra.title } : null;
}
