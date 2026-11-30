import { buildNavItems, type NavContext } from "@/app/_components/nav-items";

const tasks = [
  {
    id: "registry", menu: "data-quality", path: "/data-quality", title: "ตรวจความครบถ้วนของทะเบียน",
    action: "เปิดความครบถ้วนของข้อมูล", description: "หารายการข้อมูลไม่ครบหรือเลขเครื่องซ้ำก่อนนำทะเบียนไปใช้งาน",
    steps: ["เลือกหน่วยงานหรือใช้ตัวกรองที่บัญชีของคุณเห็น", "ตรวจช่องที่ยังไม่ครบและรายการ Serial Number ซ้ำ", "เปิดทะเบียนที่เกี่ยวข้องและตรวจสอบกับข้อมูลต้นทางก่อนแก้ไข"],
  },
  {
    id: "inspection", menu: "inspection", path: "/inspection/coverage", title: "ติดตามการตรวจนับประจำปี",
    action: "เปิดความครอบคลุมการตรวจนับ", description: "ดูว่ามีครุภัณฑ์รายการใดที่ยังไม่อยู่ในรอบตรวจนับของปีงบประมาณ",
    steps: ["เลือกปีงบประมาณที่ต้องติดตาม", "ตรวจจำนวนรายการที่อยู่และที่ยังไม่อยู่ในรอบตรวจนับ", "ใช้เมนูตรวจนับทรัพย์สินเพื่อเปิดรอบที่เกี่ยวข้องและตรวจผลรายรายการ"],
  },
  {
    id: "computer-health", menu: "agent-monitor", path: "/agent-monitor", title: "ดูสุขภาพเครื่องคอมพิวเตอร์",
    action: "เปิดสุขภาพเครื่องคอมพิวเตอร์", description: "จัดลำดับเครื่องที่ต้องติดตามจากข้อมูลที่ ATACS Agent ส่งมา",
    steps: ["ดูภาพรวม แล้วเลือกกลุ่มวิกฤตหรือเครื่องออฟไลน์", "ค้นหาชื่อเครื่องและตรวจปัญหาที่พบ พร้อมเวลาที่ส่งข้อมูลล่าสุด", "หากมีเลขทะเบียนที่ผูกไว้ ให้เปิดทะเบียนเพื่อยืนยันว่าเป็นเครื่องที่ต้องติดตาม"],
  },
  {
    id: "reports", menu: "reports", path: "/reports", title: "จัดทำและส่งออกรายงาน",
    action: "เปิดรายงาน", description: "ตรวจขอบเขตข้อมูลก่อนนำยอดหรือไฟล์ไปใช้งานต่อ",
    steps: ["เลือกมุมมองรายงานให้ตรงกับงาน", "ตรวจปีงบประมาณ หน่วยงาน และตัวกรองที่ใช้ได้ในรายงานนั้น", "ตรวจยอดและขอบเขตอีกครั้งก่อนใช้ปุ่มส่งออกหรือพิมพ์ที่แสดง"],
  },
] as const;

export function getProvincialGuideTasks(context: NavContext) {
  const visible = new Set(buildNavItems(context).map((item) => item.key));
  return tasks.map(({ menu, path, ...task }) => ({ ...task, href: visible.has(menu) ? path : null }));
}
