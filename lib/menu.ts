import type { IconName } from "@/app/_components/ui/icon";

export type AppMenuGroupKey = "overview" | "assets" | "system" | "reports" | "manuals";

export type AppMenuItem = {
  key: string;
  href: string;
  label: string;
  description: string;
  icon: IconName;
  group: AppMenuGroupKey;
  adminOnly?: boolean;
  officerOnly?: boolean;
  staffGuideAudience?: "provincial" | "district";
  hideForViewer?: boolean;
  permissionKey?: string;
  exact?: boolean;
};

/** งานประจำอยู่บน ส่วนผู้ดูแลระบบอยู่ท้ายและพับได้ (เปิดเองเมื่ออยู่ในหน้าของกลุ่มนั้น) */
export const APP_MENU_GROUPS: Array<{ key: AppMenuGroupKey; label: string; collapsible?: boolean }> = [
  { key: "overview", label: "เมนูหลัก" },
  { key: "assets", label: "งานทรัพย์สิน" },
  { key: "reports", label: "รายงาน" },
  { key: "manuals", label: "คู่มือ" },
  { key: "system", label: "ระบบและความปลอดภัย", collapsible: true },
];

export const APP_MENU_ITEMS: AppMenuItem[] = [
  {
    key: "dashboard",
    href: "/dashboard",
    label: "ภาพรวม",
    description: "หน้า dashboard หลักของระบบ",
    icon: "activity",
    group: "overview",
    exact: true,
  },
  {
    key: "assets",
    href: "/assets",
    label: "รายการทรัพย์สิน",
    description: "ค้นหา เพิ่ม แก้ไข และจัดการทะเบียนทรัพย์สิน",
    icon: "package",
    group: "overview",
    permissionKey: "assets.view",
  },
  {
    key: "scan",
    href: "/scan",
    label: "สแกน QR",
    description: "เปิดกล้องสแกนสติ๊กเกอร์ QR เพื่อดูข้อมูลครุภัณฑ์ หรือบันทึกตรวจนับเมื่อมีรอบเปิดอยู่",
    icon: "qr",
    group: "overview",
    permissionKey: "assets.view",
  },
  {
    key: "map",
    href: "/map",
    label: "แผนที่ทรัพย์สิน",
    description: "แสดงตำแหน่งหน่วยงานและทรัพย์สินบนแผนที่",
    icon: "map",
    group: "overview",
  },
  {
    key: "inspection",
    href: "/inspection",
    label: "ตรวจนับทรัพย์สิน",
    description: "บันทึกและตรวจสอบรอบตรวจนับทรัพย์สิน",
    icon: "clipboard-check",
    group: "assets",
    permissionKey: "inspection.view",
  },
  {
    key: "transfer",
    href: "/transfer",
    label: "โอนย้ายทรัพย์สิน",
    description: "จัดการการย้ายทรัพย์สินระหว่างหน่วยงาน",
    icon: "chevrons-left-right",
    group: "assets",
    hideForViewer: true,
    permissionKey: "transfer.manage",
  },
  {
    key: "disposal",
    href: "/disposal",
    label: "จำหน่ายและเหตุผิดปกติ",
    description: "บันทึกชำรุด เสนอและอนุมัติการจำหน่ายหรือสูญหาย",
    icon: "archive",
    group: "assets",
    hideForViewer: true,
    permissionKey: "disposal.manage",
  },
  {
    key: "repairs",
    href: "/repairs",
    label: "งานซ่อมบำรุง",
    description: "แจ้งซ่อม ติดตามสถานะ ค่าใช้จ่าย และประวัติการซ่อม",
    icon: "wrench",
    group: "assets",
    permissionKey: "repairs.view",
  },
  {
    key: "loans",
    href: "/loans",
    label: "ยืม-คืนครุภัณฑ์",
    description: "บันทึกการยืม กำหนดคืน และการรับคืนครุภัณฑ์",
    icon: "repeat",
    group: "assets",
    permissionKey: "loans.view",
  },
  {
    key: "agent-monitor",
    href: "/agent-monitor",
    label: "สุขภาพเครื่องคอมพิวเตอร์",
    description: "ติดตามปัญหาเครื่องจาก ATACS Agent เช่น ดิสก์ใกล้เต็ม ฮาร์ดดิสก์เสีย ไม่อัปเดต",
    icon: "monitor",
    group: "system",
    hideForViewer: true,
    permissionKey: "agent.manage",
  },
  {
    key: "agent-download",
    href: "/agent-download",
    label: "ดาวน์โหลด Agent",
    description: "ดาวน์โหลดและลงทะเบียน ATACS Agent",
    icon: "download",
    group: "system",
    officerOnly: true,
    permissionKey: "agent.manage",
  },
  {
    key: "work-groups",
    href: "/admin/settings/work-groups",
    label: "กลุ่มงาน",
    description: "สร้างและจัดการกลุ่มงานของหน่วยงานสำหรับ ATACS Agent",
    icon: "building",
    group: "system",
    permissionKey: "work-groups.manage",
  },
  {
    key: "admin-users",
    href: "/admin/users",
    label: "ผู้ใช้งาน",
    description: "จัดการบัญชี ผู้รออนุมัติ และบทบาทผู้ใช้",
    icon: "users",
    group: "system",
    permissionKey: "users.manage",
  },
  {
    key: "admin-settings",
    href: "/admin/settings",
    label: "ตั้งค่าระบบ",
    description: "ตั้งค่าระบบ เมนู หน่วยงาน และสิทธิ์",
    icon: "settings",
    group: "system",
    permissionKey: "permissions.manage",
  },
  {
    key: "admin-audit",
    href: "/admin/audit",
    label: "ประวัติการใช้งาน",
    description: "ตรวจสอบ audit log และกิจกรรมในระบบ",
    icon: "audit",
    group: "system",
    permissionKey: "audit.view",
  },
  {
    key: "admin-security",
    href: "/admin/security",
    label: "ความปลอดภัยระบบ",
    description: "สถานะเซิร์ฟเวอร์ การเข้าสู่ระบบ IP และเหตุการณ์ผิดปกติ",
    icon: "shield",
    group: "system",
    permissionKey: "audit.view",
  },
  {
    key: "reports",
    href: "/reports",
    label: "รายงาน",
    description: "รายงานสรุป มูลค่าและค่าเสื่อม งานซ่อม โอนย้าย และจำหน่าย",
    icon: "file-text",
    group: "reports",
    permissionKey: "reports.view",
  },
  {
    key: "data-quality",
    href: "/data-quality",
    label: "ความครบถ้วนของข้อมูล",
    description: "คะแนนความครบถ้วนของทะเบียนรายหน่วยงาน รายการที่ต้องเติม และ Serial ซ้ำ",
    icon: "check",
    group: "reports",
    permissionKey: "assets.view",
  },
  {
    key: "provincial-staff-guide",
    href: "/manuals/provincial-staff",
    label: "แนะนำการใช้งานสำหรับเจ้าหน้าที่ สสจ.",
    description: "ขั้นตอนสั้น ๆ แยกตามงาน พร้อมปุ่มเปิดหน้าที่เกี่ยวข้อง",
    icon: "clipboard-check",
    group: "manuals",
    staffGuideAudience: "provincial",
  },
  {
    key: "district-staff-guide",
    href: "/manuals/district-staff",
    label: "แนะนำการใช้งานสำหรับเจ้าหน้าที่ สสอ.",
    description: "ขั้นตอนติดตามทะเบียนและการตรวจนับของหน่วยงานในความดูแล",
    icon: "clipboard-check",
    group: "manuals",
    staffGuideAudience: "district",
  },
  {
    key: "manuals",
    href: "/manuals",
    label: "คู่มือการใช้งาน",
    description: "คู่มือพร้อมภาพประกอบ แบ่งตามหัวข้อการใช้งานระบบ",
    icon: "file-text",
    group: "manuals",
  },
];

export function menuSettingKey(menuKey: string) {
  return `menu.${menuKey}.enabled`;
}
