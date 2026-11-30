import { buildNavItems, type NavContext } from "@/app/_components/nav-items";

export type StaffTourAudience = "provincial" | "district" | "admin" | "officer" | "viewer";
export type StaffTourStep = { href: string; target: string; title: string; instructions: readonly string[] };
export type StaffTour = { audience: StaffTourAudience; steps: StaffTourStep[] };

const OVERVIEW: StaffTourStep = {
  href: "/dashboard",
  target: "overview",
  title: "เริ่มจากภาพรวมครุภัณฑ์",
  instructions: ["ตรวจขอบเขตหน่วยงานที่แสดง แล้วดูยอดภาพรวมก่อนเลือกงานที่จะติดตาม", "กดถัดไปเพื่อดูหน้าจริงทีละขั้น ระบบจะไม่บันทึกหรือแก้ไขข้อมูลให้"],
};

const PROFILE: StaffTourStep = {
  href: "/profile",
  target: "profile",
  title: "ตรวจข้อมูลบัญชีของคุณ",
  instructions: [
    "ตรวจชื่อ-นามสกุล ตำแหน่ง และหน่วยงาน ชื่อควรตรงกับบัตร เพราะใช้ผูก Provider ID",
    "ดูอุปกรณ์ที่เข้าสู่ระบบด้วยบัญชีนี้ ถ้าพบเครื่องที่ไม่ใช่ของคุณ ให้กดออกจากระบบเครื่องอื่นทั้งหมด",
    "เปิดคู่มือการใช้งาน หรือกด แนะนำการใช้งาน ในเมนูด้านซ้ายเพื่อดูขั้นตอนนี้อีกครั้ง",
  ],
};

/** ขั้นตอนเฉพาะเจ้าหน้าที่ สสจ./สสอ. (เดิม) — ตรวจภาพรวมของหน่วยงานในพื้นที่ */
function areaSteps(audience: "provincial" | "district", links: Map<string, string>, context: NavContext): StaffTourStep[] {
  const steps: StaffTourStep[] = [OVERVIEW];
  const assets = links.get("officer-assets");
  if (audience === "district" && assets && assets !== "/profile" && context.grantedPermissions.includes("assets.view")) {
    steps.push({ href: assets, target: "registry", title: "เปิดทะเบียนของหน่วยงานในความดูแล", instructions: [assets === "/facilities" ? "เลือกหน่วยงานที่รับผิดชอบจากรายการ" : "ตรวจชื่อหน่วยงานที่หัวทะเบียน", "ลองค้นหาชื่อครุภัณฑ์หรือเลขทะเบียนได้โดยไม่ต้องปิดคำแนะนำ"] });
  }
  if (links.has("data-quality")) steps.push({ href: "/data-quality", target: "quality", title: "ตรวจความครบถ้วนของทะเบียน", instructions: ["ใช้ตัวกรองเลือกหน่วยงานที่ต้องการ แล้วตรวจช่องที่ข้อมูลยังไม่ครบและเลข Serial Number ซ้ำ", "ใช้เลขทะเบียนอ้างอิงเมื่อติดตามกับเจ้าของข้อมูล"] });
  if (links.has("inspection")) steps.push({ href: "/inspection/coverage", target: "coverage", title: "ติดตามความครอบคลุมการตรวจนับ", instructions: ["เลือกปีงบประมาณและหน่วยงานที่ต้องการติดตาม", "ตรวจรายการที่ยังไม่อยู่ในรอบ การอยู่ในรอบไม่ได้แปลว่าตรวจเสร็จแล้ว"] });
  if (audience === "provincial" && links.has("agent-monitor")) steps.push({ href: "/agent-monitor", target: "health", title: "ดูสุขภาพเครื่องคอมพิวเตอร์", instructions: ["ดูจำนวนเครื่องที่มีปัญหาวิกฤตหรือออฟไลน์", "ตรวจเวลาที่ส่งข้อมูลล่าสุดและทะเบียนที่ผูกไว้ก่อนติดตาม"] });
  if (links.has("reports")) steps.push({ href: "/reports", target: "reports", title: "จัดทำและส่งออกรายงาน", instructions: ["เลือกมุมมองรายงานให้ตรงกับงาน", "ตรวจปีงบประมาณและชื่อหน่วยงานก่อนส่งออก อย่าใช้ยอดแทนทั้งอำเภอหากรายงานแสดงเพียงหน่วยงานเดียว"] });
  return steps;
}

const ADD_GUIDE: StaffTourStep = {
  href: "/assets/add-guide",
  target: "add-guide",
  title: "คู่มือเพิ่มครุภัณฑ์",
  instructions: [
    "เลือกวิธีเพิ่ม: กรอกแบบฟอร์มทีละรายการ หรือนำเข้า CSV / Excel ครั้งละหลายรายการ",
    "กดชื่อประเภทครุภัณฑ์เพื่อดูช่องที่ต้องกรอกเพิ่ม อายุการใช้งาน และดาวน์โหลดไฟล์ CSV ตัวอย่างของประเภทนั้น",
    "ในฟอร์มเพิ่มทรัพย์สินมีลิงก์ วิธีกรอกประเภทนี้ ใต้ช่องประเภท เปิดคู่มือในแท็บใหม่ได้โดยข้อมูลที่กรอกไม่หาย",
  ],
};

function addGuideStep(context: NavContext) {
  return context.grantedPermissions.includes("assets.create") ? [ADD_GUIDE] : [];
}

function adminSteps(links: Map<string, string>, context: NavContext): StaffTourStep[] {
  const steps: StaffTourStep[] = [OVERVIEW];
  if (links.has("admin-users")) steps.push({ href: "/admin/users", target: "users", title: "อนุมัติและดูแลผู้ใช้งาน", instructions: [
    "ตรวจคำขอที่รออนุมัติ: ชื่อ ตำแหน่ง หน่วยงาน และวิธีที่ใช้สมัคร (Username, ThaiD, Google หรือ Provider ID)",
    "กำหนดบทบาทและหน่วยงานให้ตรงหน้าที่ก่อนอนุมัติ ระวังบัญชีซ้ำของคนเดียวกัน",
    "เมื่อหน้าที่เปลี่ยนหรือย้ายงาน ให้ปรับสิทธิ์หรือระงับบัญชี",
  ] });
  if (links.has("admin-security")) steps.push({ href: "/admin/security", target: "security", title: "ติดตามความปลอดภัยระบบ", instructions: [
    "ดูเหตุการณ์ผิดปกติ IP ที่น่าสงสัย และบัญชีหรือ IP ที่ถูกล็อกชั่วคราว (ปลดล็อกได้จากหน้านี้)",
    "ดูเซสชันที่เข้าสู่ระบบอยู่ และสั่งออกจากระบบเครื่องที่น่าสงสัยได้",
    "ส่วนวิธีเข้าสู่ระบบใช้เลือกว่า Username/Password ใช้ได้ทุกคน เฉพาะผู้ดูแลระบบ หรือปิด",
  ] });
  if (links.has("admin-settings")) steps.push({ href: "/admin/settings", target: "settings", title: "ตั้งค่าระบบ", instructions: [
    "ตั้งค่าหน่วยงาน กลุ่มงาน ประเภทอุปกรณ์ สิทธิ์รายบทบาท และเมนูที่แต่ละบทบาทเห็น",
    "จัดการ ATACS Agent ประกาศ และโหมดปิดปรับปรุงระบบจากหน้านี้",
    "หลังปรับสิทธิ์ ให้ตรวจด้วยบัญชีบทบาทที่เกี่ยวข้องอีกครั้ง",
  ] });
  if (links.has("admin-audit")) steps.push({ href: "/admin/audit", target: "audit", title: "ตรวจประวัติการใช้งาน", instructions: [
    "กรองผู้ดำเนินการ การกระทำ ประเภทข้อมูล และช่วงวันที่ เพื่อดูว่าใครเปลี่ยนอะไรเมื่อไร",
    "ใช้ประกอบการตอบผู้ตรวจสอบ หรือส่งออกเมื่อมีสิทธิ์",
  ] });
  steps.push(...addGuideStep(context));
  if (links.has("reports")) steps.push({ href: "/reports", target: "reports", title: "รายงานภาพรวมจังหวัด", instructions: ["เลือกมุมมองรายงานและหน่วยงาน ตรวจปีงบประมาณก่อนพิมพ์หรือส่งออก"] });
  return steps;
}

function officerSteps(links: Map<string, string>, context: NavContext): StaffTourStep[] {
  const steps: StaffTourStep[] = [OVERVIEW];
  const assets = links.get("officer-assets");
  if (assets && assets !== "/profile" && context.grantedPermissions.includes("assets.view")) steps.push({ href: assets, target: "registry", title: "ทะเบียนทรัพย์สินของหน่วยงาน", instructions: [
    assets === "/facilities" ? "เลือกหน่วยงานที่รับผิดชอบจากรายการ" : "ตรวจชื่อหน่วยงานที่หัวทะเบียนว่าเป็นหน่วยงานของคุณ",
    "ค้นหาด้วยชื่อ เลขทะเบียน หรือ Serial Number ก่อนเพิ่มรายการใหม่ เพื่อกันข้อมูลซ้ำ",
    "ช่องหน่วยงานและกลุ่มงานพิมพ์ค้นหาได้ เลือกจากรายการที่ขึ้นมา",
  ] });
  if (assets && assets !== "/profile" && context.grantedPermissions.includes("assets.view")) steps.push(...addGuideStep(context));
  if (links.has("scan")) steps.push({ href: "/scan", target: "scan", title: "สแกน QR บนครุภัณฑ์", instructions: [
    "กดเปิดกล้อง แล้วกดอนุญาตเมื่อเบราว์เซอร์ถามสิทธิ์กล้อง",
    "ส่อง QR บนสติกเกอร์ ระบบจะเปิดหน้าครุภัณฑ์รายการนั้นให้",
  ] });
  if (links.has("inspection")) steps.push({ href: "/inspection", target: "inspection", title: "ตรวจนับพัสดุประจำปี", instructions: [
    "เปิดรอบตรวจนับตามกลุ่มงาน กำหนดคณะกรรมการ แล้วสแกน QR หรือค้นหาเพื่อบันทึกผล",
    "พื้นที่ไม่มีสัญญาณใช้โหมดสแกนต่อเนื่อง / ออฟไลน์ ระบบส่งผลให้เมื่อกลับมามีสัญญาณ",
    "ตรวจครบแล้วปิดรอบ และพิมพ์ใบตรวจสอบพัสดุประจำปี",
  ] });
  if (links.has("repairs")) steps.push({ href: "/repairs", target: "repairs", title: "แจ้งและติดตามงานซ่อม", instructions: ["แจ้งซ่อมจากหน้าครุภัณฑ์หรือจากหน้านี้ ระบุอาการและความเร่งด่วน", "ปรับสถานะจนปิดงาน พร้อมผลซ่อมและค่าใช้จ่าย"] });
  if (links.has("loans")) steps.push({ href: "/loans", target: "loans", title: "ยืม-คืนครุภัณฑ์", instructions: ["บันทึกผู้ยืมและกำหนดคืน เมื่อได้รับคืนให้กดรับคืนพร้อมระบุสภาพ", "รายการเกินกำหนดคืนแสดงเป็นสีแดง"] });
  if (links.has("transfer")) steps.push({ href: "/transfer", target: "transfer", title: "โอนย้ายทรัพย์สิน", instructions: ["ค้นหารายการ เลือกหน่วยงานปลายทาง ระบุผู้ครอบครองใหม่และเหตุผล", "ใช้เมื่อย้ายถาวร หากให้ยืมชั่วคราวให้ใช้เมนูยืม-คืน"] });
  if (links.has("agent-download")) steps.push({ href: "/agent-download", target: "agent", title: "ติดตั้ง ATACS Agent บนคอมพิวเตอร์", instructions: ["เลือกกลุ่มงาน ดาวน์โหลดตัวติดตั้ง แล้วรันด้วยสิทธิ์ Administrator", "ติดตั้งทับรุ่นเดิมได้ ระบบใช้ทะเบียนเครื่องเดิม ไม่สร้างรายการซ้ำ"] });
  return steps;
}

function viewerSteps(links: Map<string, string>): StaffTourStep[] {
  const steps: StaffTourStep[] = [OVERVIEW];
  if (links.has("assets")) steps.push({ href: "/assets", target: "assets", title: "ค้นหาทรัพย์สิน", instructions: ["ค้นหาด้วยชื่อ เลขทะเบียน หรือ Serial Number แล้วเปิดรายละเอียด", "บัญชีผู้ดูข้อมูลดูได้อย่างเดียว หากต้องแก้ไขให้แจ้งเจ้าหน้าที่ของหน่วยงาน"] });
  if (links.has("reports")) steps.push({ href: "/reports", target: "reports", title: "อ่านรายงาน", instructions: ["เลือกมุมมองรายงาน ตรวจตัวกรองและปีงบประมาณก่อนอ่านยอดรวม"] });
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
