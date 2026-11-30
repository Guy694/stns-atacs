import { buildNavItems, type NavContext } from "@/app/_components/nav-items";

export type StaffTourAudience = "provincial" | "district";
export type StaffTourStep = { href: string; target: string; title: string; instructions: readonly string[] };
export type StaffTour = { audience: StaffTourAudience; steps: StaffTourStep[] };

export function staffTour(context: NavContext): StaffTour | null {
  const links = new Map(buildNavItems(context).map((item) => [item.key, item.href]));
  const audience = links.has("provincial-staff-guide") ? "provincial" : links.has("district-staff-guide") ? "district" : null;
  if (!audience) return null;
  const steps: StaffTourStep[] = [{ href: "/dashboard", target: "overview", title: "เริ่มจากภาพรวมครุภัณฑ์", instructions: ["ตรวจขอบเขตหน่วยงานที่แสดง แล้วดูยอดภาพรวมก่อนเลือกงานที่จะติดตาม", "กดถัดไปเพื่อดูหน้าจริงทีละขั้น ระบบจะไม่บันทึกหรือแก้ไขข้อมูลให้"] }];
  const assets = links.get("officer-assets") ?? (links.has("assets") ? `/facilities/${context.user.facilityId}` : null);
  if (audience === "district" && assets && assets !== "/profile" && context.grantedPermissions.includes("assets.view")) {
    steps.push({ href: assets, target: "registry", title: "เปิดทะเบียนของหน่วยงานในความดูแล", instructions: [assets === "/facilities" ? "เลือกหน่วยงานที่รับผิดชอบจากรายการ" : "ตรวจชื่อหน่วยงานที่หัวทะเบียน", "ลองค้นหาชื่อครุภัณฑ์หรือเลขทะเบียนได้โดยไม่ต้องปิดคำแนะนำ"] });
  }
  if (links.has("data-quality")) steps.push({ href: "/data-quality", target: "quality", title: "ตรวจความครบถ้วนของทะเบียน", instructions: ["ใช้ตัวกรองเลือกหน่วยงานที่ต้องการ แล้วตรวจช่องที่ข้อมูลยังไม่ครบและเลข Serial Number ซ้ำ", "ใช้เลขทะเบียนอ้างอิงเมื่อติดตามกับเจ้าของข้อมูล"] });
  if (links.has("inspection")) steps.push({ href: "/inspection/coverage", target: "coverage", title: "ติดตามความครอบคลุมการตรวจนับ", instructions: ["เลือกปีงบประมาณและหน่วยงานที่ต้องการติดตาม", "ตรวจรายการที่ยังไม่อยู่ในรอบ การอยู่ในรอบไม่ได้แปลว่าตรวจเสร็จแล้ว"] });
  if (audience === "provincial" && links.has("agent-monitor")) steps.push({ href: "/agent-monitor", target: "health", title: "ดูสุขภาพเครื่องคอมพิวเตอร์", instructions: ["ดูจำนวนเครื่องที่มีปัญหาวิกฤตหรือออฟไลน์", "ตรวจเวลาที่ส่งข้อมูลล่าสุดและทะเบียนที่ผูกไว้ก่อนติดตาม"] });
  if (links.has("reports")) steps.push({ href: "/reports", target: "reports", title: "จัดทำและส่งออกรายงาน", instructions: ["เลือกมุมมองรายงานให้ตรงกับงาน", "ตรวจปีงบประมาณและชื่อหน่วยงานก่อนส่งออก อย่าใช้ยอดแทนทั้งอำเภอหากรายงานแสดงเพียงหน่วยงานเดียว"] });
  return { audience, steps };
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
