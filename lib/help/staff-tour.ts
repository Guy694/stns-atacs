import { buildNavItems, type NavContext } from "@/app/_components/nav-items";

export type StaffTourAudience = "provincial" | "district" | "admin" | "officer" | "viewer";
export type StaffTourStep = { href: string; target: string; title: string; instructions: readonly string[] };
export type StaffTour = { audience: StaffTourAudience; steps: StaffTourStep[] };

/**
 * เป้าหมายที่ขั้นตอนชี้ได้ (ค่า data-staff-tour ในหน้า) — ชี้ปุ่ม/กล่องที่ต้องกดจริง ไม่ใช่หัวข้อหน้า
 * "asset-add" (ปุ่ม + เพิ่มทรัพย์สิน) และ "quality-fill" (ดาวน์โหลดไฟล์เติมข้อมูล) อยู่ในหน้าทะเบียน / ความครบถ้วนข้อมูล
 */
export const STAFF_TOUR_TARGETS = [
  "overview-kpi",
  "registry",
  "asset-add",
  "assets",
  "add-guide-methods",
  "quality-fill",
  "coverage-filter",
  "health-devices",
  "report-menu",
  "users-pending",
  "security-summary",
  "settings-menu",
  "audit-filter",
  "scan-camera",
  "inspection-new",
  "repairs-new",
  "loans-new",
  "transfer-search",
  "agent-install",
  "profile-sessions",
] as const;
export type StaffTourTarget = (typeof STAFF_TOUR_TARGETS)[number];

const OVERVIEW: StaffTourStep = {
  href: "/dashboard",
  target: "overview-kpi",
  title: "เริ่มจากภาพรวมครุภัณฑ์",
  instructions: [
    "ดูตัวเลขในกล่องสรุป: ครุภัณฑ์ทั้งหมด พร้อมใช้งาน และมูลค่ารวม กดกล่องตัวเลขเพื่อเปิดรายการนั้น",
    "ตรวจขอบเขตหน่วยงานใต้หัวข้อหน้า ถ้าต้องการดูเฉพาะบางหน่วยงานให้เลือกในตัวกรองด้านบน",
    "กดถัดไปเพื่อดูหน้าจริงทีละขั้น ระบบจะไม่บันทึกหรือแก้ไขข้อมูลให้",
  ],
};

const PROFILE: StaffTourStep = {
  href: "/profile",
  target: "profile-sessions",
  title: "ตรวจข้อมูลบัญชีของคุณ",
  instructions: [
    "ดูกล่อง อุปกรณ์ที่เข้าสู่ระบบด้วยบัญชีนี้ ถ้าพบเครื่องที่ไม่ใช่ของคุณ ให้กดปุ่ม ออกจากระบบเครื่องอื่นทั้งหมด แล้วเปลี่ยนรหัสผ่าน",
    "ตรวจชื่อ-นามสกุลและอีเมลในส่วนแก้ไขข้อมูลส่วนตัว ชื่อควรตรงกับบัตร เพราะใช้ผูก Provider ID",
    "ดูขั้นตอนนี้อีกครั้งได้ทุกเมื่อ: กดชื่อของคุณที่มุมขวาบน แล้วเลือก แนะนำการใช้งาน",
  ],
};

const QUALITY_FILL_LINE = "กด ดาวน์โหลดไฟล์เติมข้อมูล กรอกใน Excel แล้วนำเข้ากลับที่รายการทรัพย์สิน › นำเข้า CSV";
const BULK_EDIT_LINE = "ติ๊กเลือกหลายรายการแล้วกด แก้หลายรายการ เพื่อกำหนดประเภทเงิน แหล่งเงิน หรือวิธีการได้มาพร้อมกัน";

const REPORTS_MENU_LINE = "กดการ์ดรายงานที่ต้องการในเมนูนี้ (บนมือถือเลือกจากรายการ) แล้วตรวจชื่อรายงานในแถบ กำลังดูรายงาน";

/** ขั้นตอนเฉพาะเจ้าหน้าที่ สสจ./สสอ. (เดิม) — ตรวจภาพรวมของหน่วยงานในพื้นที่ */
function areaSteps(audience: "provincial" | "district", links: Map<string, string>, context: NavContext): StaffTourStep[] {
  const steps: StaffTourStep[] = [OVERVIEW];
  const assets = links.get("officer-assets");
  if (audience === "district" && assets && assets !== "/profile" && context.grantedPermissions.includes("assets.view")) {
    steps.push({ href: assets, target: "registry", title: "เปิดทะเบียนของหน่วยงานในความดูแล", instructions: [assets === "/facilities" ? "เลือกหน่วยงานที่รับผิดชอบจากรายการ" : "ตรวจชื่อหน่วยงานที่หัวทะเบียน", "ลองค้นหาชื่อครุภัณฑ์หรือเลขทะเบียนได้โดยไม่ต้องปิดคำแนะนำ"] });
  }
  if (links.has("data-quality")) steps.push({ href: "/data-quality", target: "quality-fill", title: "ตรวจความครบถ้วนของทะเบียน", instructions: [
    "เลือกหน่วยงานในตัวกรอง แล้วกดหัวข้อที่ยังไม่ครบเพื่อดูรายการ และตรวจเลข Serial Number ซ้ำ",
    QUALITY_FILL_LINE,
    "ใช้เลขทะเบียนอ้างอิงเมื่อติดตามกับเจ้าของข้อมูล",
  ] });
  if (links.has("inspection")) steps.push({ href: "/inspection/coverage", target: "coverage-filter", title: "ติดตามความครอบคลุมการตรวจนับ", instructions: ["เลือกปีงบประมาณ อำเภอ และหน่วยงานในแถบนี้ แล้วกดปุ่ม แสดง", "ตรวจรายการที่ยังไม่อยู่ในรอบด้านล่าง การอยู่ในรอบไม่ได้แปลว่าตรวจเสร็จแล้ว"] });
  if (audience === "provincial" && links.has("agent-monitor")) steps.push({ href: "/agent-monitor", target: "health-devices", title: "ดูสุขภาพเครื่องคอมพิวเตอร์", instructions: ["กดแท็บ มีปัญหา หรือ วิกฤต ในรายการเครื่องนี้เพื่อดูเครื่องที่ต้องแก้ไข และดูจำนวนเครื่องออฟไลน์ในกล่องสรุปด้านบน", "ตรวจเวลาติดต่อล่าสุดและเลขทะเบียนที่ผูกไว้ก่อนติดตาม"] });
  if (links.has("reports")) steps.push({ href: "/reports", target: "report-menu", title: "จัดทำและส่งออกรายงาน", instructions: [REPORTS_MENU_LINE, "ตรวจปีงบประมาณและชื่อหน่วยงานก่อนกดดาวน์โหลด อย่าใช้ยอดแทนทั้งอำเภอหากรายงานแสดงเพียงหน่วยงานเดียว"] });
  return steps;
}

const ADD_GUIDE: StaffTourStep = {
  href: "/assets/add-guide",
  target: "add-guide-methods",
  title: "คู่มือเพิ่มครุภัณฑ์",
  instructions: [
    "เลือกวิธีเพิ่มจากกล่องนี้: กรอกแบบฟอร์มทีละรายการ หรือนำเข้า CSV / Excel ครั้งละหลายรายการ",
    "เลื่อนลงไปกดชื่อประเภทครุภัณฑ์เพื่อดูช่องที่ต้องกรอกเพิ่ม อายุการใช้งาน และดาวน์โหลดไฟล์ CSV ตัวอย่างของประเภทนั้น",
    "ในฟอร์มเพิ่มทรัพย์สินมีลิงก์ วิธีกรอกประเภทนี้ ใต้ช่องประเภท เปิดคู่มือในแท็บใหม่ได้โดยข้อมูลที่กรอกไม่หาย",
  ],
};

function addGuideStep(context: NavContext) {
  return context.grantedPermissions.includes("assets.create") ? [ADD_GUIDE] : [];
}

function adminSteps(links: Map<string, string>, context: NavContext): StaffTourStep[] {
  const steps: StaffTourStep[] = [OVERVIEW];
  if (links.has("admin-users")) steps.push({ href: "/admin/users", target: "users-pending", title: "อนุมัติและดูแลผู้ใช้งาน", instructions: [
    "ตรวจคำขอในตาราง ผู้ลงทะเบียนรออนุมัติ: ชื่อ ตำแหน่ง หน่วยงาน และวิธีที่ใช้สมัคร (Username, ThaiD, Google หรือ Provider ID)",
    "กำหนดบทบาทและหน่วยงานให้ตรงหน้าที่ แล้วกดอนุมัติรายคน หรือติ๊กหลายคนแล้วกด อนุมัติที่เลือก ระวังบัญชีซ้ำของคนเดียวกัน",
    "เมื่อหน้าที่เปลี่ยนหรือย้ายงาน ให้ปรับสิทธิ์หรือระงับบัญชีในตาราง ผู้ใช้งานระบบ ด้านล่าง",
  ] });
  if (links.has("admin-security")) steps.push({ href: "/admin/security", target: "security-summary", title: "ติดตามความปลอดภัยระบบ", instructions: [
    "ดูกล่องสรุป: เข้าสู่ระบบสำเร็จ รหัสผ่านไม่ถูกต้อง และถูกล็อกชั่วคราว ถ้าตัวเลขสูงผิดปกติให้ดู IP ที่น่าสงสัยด้านล่าง (ปลดล็อกได้จากหน้านี้)",
    "ดูเซสชันที่เข้าสู่ระบบอยู่ และสั่งออกจากระบบเครื่องที่น่าสงสัยได้",
    "ส่วนวิธีเข้าสู่ระบบใช้เลือกว่า Username/Password ใช้ได้ทุกคน เฉพาะผู้ดูแลระบบ หรือปิด",
  ] });
  if (links.has("admin-settings")) steps.push({ href: "/admin/settings", target: "settings-menu", title: "ตั้งค่าระบบ", instructions: [
    "กดการ์ดในกลุ่มนี้เพื่อตั้งค่าหน่วยงาน กลุ่มงาน ประเภทอุปกรณ์ สิทธิ์รายบทบาท และเมนูที่แต่ละบทบาทเห็น",
    "จัดการ ATACS Agent ประกาศ และโหมดปิดปรับปรุงระบบจากการ์ดในหน้านี้",
    "หลังปรับสิทธิ์ ให้ตรวจด้วยบัญชีบทบาทที่เกี่ยวข้องอีกครั้ง",
  ] });
  if (links.has("admin-audit")) steps.push({ href: "/admin/audit", target: "audit-filter", title: "ตรวจประวัติการใช้งาน", instructions: [
    "เลือกผู้ดำเนินการ การกระทำ ประเภทข้อมูล และช่วงวันที่ในแถบค้นหานี้ แล้วกดค้นหา เพื่อดูว่าใครเปลี่ยนอะไรเมื่อไร",
    "ใช้ประกอบการตอบผู้ตรวจสอบ หรือส่งออกเมื่อมีสิทธิ์",
  ] });
  if (links.has("assets") && context.grantedPermissions.includes("assets.view")) {
    const canCreate = context.grantedPermissions.includes("assets.create");
    steps.push({ href: links.get("assets") ?? "/assets", target: canCreate ? "asset-add" : "assets", title: "ทะเบียนทรัพย์สินทั้งจังหวัด", instructions: [
      canCreate ? "กดปุ่ม + เพิ่มทรัพย์สิน เพื่อเพิ่มทีละรายการ หรือใช้ นำเข้า CSV เมื่อมีหลายรายการ" : "ค้นหาด้วยชื่อ เลขทะเบียน หรือ Serial Number แล้วเปิดรายละเอียด",
      BULK_EDIT_LINE,
    ] });
  }
  steps.push(...addGuideStep(context));
  if (links.has("reports")) steps.push({ href: "/reports", target: "report-menu", title: "รายงานภาพรวมจังหวัด", instructions: [REPORTS_MENU_LINE, "ตรวจปีงบประมาณและหน่วยงานก่อนพิมพ์หรือส่งออก"] });
  return steps;
}

function officerSteps(links: Map<string, string>, context: NavContext): StaffTourStep[] {
  const steps: StaffTourStep[] = [OVERVIEW];
  const assets = links.get("officer-assets");
  const canCreate = context.grantedPermissions.includes("assets.create");
  if (assets && assets !== "/profile" && context.grantedPermissions.includes("assets.view")) steps.push({ href: assets, target: canCreate && assets !== "/facilities" ? "asset-add" : "registry", title: "ทะเบียนทรัพย์สินของหน่วยงาน", instructions: [
    assets === "/facilities" ? "เลือกหน่วยงานที่รับผิดชอบจากรายการ" : "ตรวจชื่อหน่วยงานที่หัวทะเบียนว่าเป็นหน่วยงานของคุณ",
    canCreate
      ? "ค้นหาด้วยชื่อ เลขทะเบียน หรือ Serial Number ก่อน ถ้ายังไม่มีจึงกดปุ่ม + เพิ่มทรัพย์สิน เพื่อกันข้อมูลซ้ำ"
      : "ค้นหาด้วยชื่อ เลขทะเบียน หรือ Serial Number แล้วเปิดรายละเอียด",
    ...(canCreate ? [BULK_EDIT_LINE] : []),
    "ช่องหน่วยงานและกลุ่มงานพิมพ์ค้นหาได้ เลือกจากรายการที่ขึ้นมา",
  ] });
  if (assets && assets !== "/profile" && context.grantedPermissions.includes("assets.view")) steps.push(...addGuideStep(context));
  if (links.has("scan")) steps.push({ href: "/scan", target: "scan-camera", title: "สแกน QR บนครุภัณฑ์", instructions: [
    "กดปุ่ม เปิดกล้องสแกน แล้วกดอนุญาตเมื่อเบราว์เซอร์ถามสิทธิ์กล้อง",
    "ส่อง QR บนสติกเกอร์ให้อยู่ในกรอบ ระบบจะเปิดหน้าครุภัณฑ์รายการนั้นให้ สแกนไม่ได้ให้พิมพ์เลขครุภัณฑ์ในช่องด้านล่าง",
  ] });
  if (links.has("inspection")) steps.push({ href: "/inspection", target: "inspection-new", title: "ตรวจนับพัสดุประจำปี", instructions: [
    "กดปุ่ม เริ่มรอบตรวจนับใหม่ เลือกหน่วยงาน กลุ่มงาน ช่วงวันที่ และคณะกรรมการตรวจนับ แล้วบันทึก",
    "เปิดรอบแล้วสแกน QR หรือค้นหาเพื่อบันทึกผล พื้นที่ไม่มีสัญญาณใช้โหมดสแกนต่อเนื่อง / ออฟไลน์ ระบบส่งผลให้เมื่อกลับมามีสัญญาณ",
    "ตรวจครบแล้วปิดรอบ และพิมพ์ใบตรวจสอบพัสดุประจำปี ส่วนปุ่ม ความครอบคลุมประจำปี ใช้ดูรายการที่ยังไม่อยู่ในรอบ",
  ] });
  if (links.has("repairs")) steps.push({ href: "/repairs", target: "repairs-new", title: "แจ้งและติดตามงานซ่อม", instructions: ["กดปุ่ม แจ้งซ่อม แล้วเลือกครุภัณฑ์ ระบุอาการและความเร่งด่วน (หรือกดแจ้งซ่อมจากหน้ารายละเอียดครุภัณฑ์)", "เลือกแท็บสถานะเพื่อติดตาม แล้วเปิดงานเพื่อปรับสถานะจนปิดงาน พร้อมผลซ่อมและค่าใช้จ่าย"] });
  if (links.has("loans")) steps.push({ href: "/loans", target: "loans-new", title: "ยืม-คืนครุภัณฑ์", instructions: ["กดปุ่ม บันทึกการยืม แล้วระบุผู้ยืมและกำหนดคืน", "เมื่อได้รับคืนให้กดรับคืนในรายการ กำลังถูกยืม พร้อมระบุสภาพ รายการเกินกำหนดคืนแสดงเป็นสีแดง"] });
  if (links.has("transfer")) steps.push({ href: "/transfer", target: "transfer-search", title: "โอนย้ายทรัพย์สิน", instructions: ["พิมพ์ชื่อหรือเลขทะเบียนในช่องค้นหานี้แล้วกด ค้นหา จากนั้นกด โอนย้ายทรัพย์สินนี้ เลือกหน่วยงานปลายทาง ระบุผู้ครอบครองใหม่และเหตุผล", "ใช้เมื่อย้ายถาวร หากให้ยืมชั่วคราวให้ใช้เมนูยืม-คืน"] });
  if (links.has("agent-download")) steps.push({ href: "/agent-download", target: "agent-install", title: "ติดตั้ง ATACS Agent บนคอมพิวเตอร์", instructions: ["เลือกหน่วยงาน กลุ่มงาน และระบบปฏิบัติการในกล่องนี้ แล้วคัดลอกคำสั่งไปวางที่เครื่องด้วยสิทธิ์ Administrator", "ติดตั้งทับรุ่นเดิมได้ ระบบใช้ทะเบียนเครื่องเดิม ไม่สร้างรายการซ้ำ"] });
  return steps;
}

function viewerSteps(links: Map<string, string>): StaffTourStep[] {
  const steps: StaffTourStep[] = [OVERVIEW];
  if (links.has("assets")) steps.push({ href: "/assets", target: "assets", title: "ค้นหาทรัพย์สิน", instructions: ["ค้นหาด้วยชื่อ เลขทะเบียน หรือ Serial Number แล้วเปิดรายละเอียด", "บัญชีผู้ดูข้อมูลดูได้อย่างเดียว หากต้องแก้ไขให้แจ้งเจ้าหน้าที่ของหน่วยงาน"] });
  if (links.has("reports")) steps.push({ href: "/reports", target: "report-menu", title: "อ่านรายงาน", instructions: [REPORTS_MENU_LINE, "ตรวจตัวกรองและปีงบประมาณก่อนอ่านยอดรวม"] });
  return steps;
}

export function staffTour(context: NavContext): StaffTour {
  const links = new Map(buildNavItems(context).map((item) => [item.key, item.href]));
  const role = context.user.role;
  if (role === "admin") return { audience: "admin", steps: [...adminSteps(links, context), PROFILE] };
  if (role === "viewer") return { audience: "viewer", steps: [...viewerSteps(links), PROFILE] };
  if (links.has("provincial-staff-guide")) return { audience: "provincial", steps: areaSteps("provincial", links, context) };
  if (links.has("district-staff-guide")) return { audience: "district", steps: areaSteps("district", links, context) };
  return { audience: "officer", steps: [...officerSteps(links, context), PROFILE] };
}

export const STAFF_TOUR_START_PARAM = "staffTour";
export function tourStorageKey(userId: number, audience: StaffTourAudience) {
  return `atacs:staff-tour:v1:${audience}:${userId}`;
}
export function tourPathMatches(pathname: string, href: string) {
  const path = pathname.replace(/\/+$/, "");
  const destination = href.replace(/\/+$/, "");
  return path === destination || (destination === "/facilities" && /^\/facilities\/[1-9]\d*$/.test(path));
}

export function resumeStaffTourIndex(steps: readonly StaffTourStep[], savedHref: string | null, pathname: string) {
  const index = steps.findIndex((step) => step.href === savedHref && tourPathMatches(pathname, step.href));
  return index >= 0 ? index : null;
}
