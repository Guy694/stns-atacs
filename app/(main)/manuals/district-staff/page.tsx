import { redirect } from "next/navigation";

import { buildNavItems, matchesStaffGuideAudience } from "@/app/_components/nav-items";
import { getMenuVisibility } from "@/lib/app-settings";
import { getCurrentUser } from "@/lib/auth";
import { getGuideFacility } from "@/lib/provincial-staff-guide";
import { listGrantedPermissions } from "@/lib/role-permissions";

import { StaffGuide } from "../_components/staff-guide";

const title = "แนะนำการใช้งานสำหรับเจ้าหน้าที่ สสอ.";
export const metadata = { title: `${title} | ATACS` };

export default async function DistrictStaffGuidePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "viewer") redirect("/manuals");

  const facility = await getGuideFacility(user.facilityId);
  const navUser = { ...user, facilityTypecode: facility?.typecode };
  if (!matchesStaffGuideAudience(navUser, "district")) redirect("/manuals");

  const [grantedPermissions, menuVisibility] = await Promise.all([listGrantedPermissions(user.role), getMenuVisibility()]);
  const links = new Map(buildNavItems({ user: navUser, grantedPermissions, menuVisibility }).map((item) => [item.key, item.href]));
  const assetsHref = grantedPermissions.includes("assets.view")
    ? links.get("officer-assets") ?? links.get("assets") ?? null
    : null;

  return (
    <StaffGuide
      title={title}
      showTour={menuVisibility["district-staff-guide"]}
      intro="เริ่มจากหน่วยงานในความดูแล แล้วตรวจทะเบียน ติดตามการตรวจนับ และออกรายงานตามขอบเขตที่บัญชีของคุณเข้าถึงได้"
      tasks={[
        {
          id: "facilities", title: "เปิดทะเบียนของหน่วยงานในความดูแล", action: "เปิดทะเบียนทรัพย์สิน",
          description: "ใช้เมนูหน่วยงานในความดูแล หรือรายการทรัพย์สิน หากบัญชีดูแลเพียงหน่วยงานเดียว",
          steps: ["หากเห็นรายชื่อหน่วยงาน ให้เลือก สสอ. หรือ รพ.สต. ที่ระบบแสดง", "ตรวจชื่อหน่วยงานก่อนค้นหาด้วยชื่อครุภัณฑ์หรือเลขทะเบียน", "หากไม่พบหน่วยงานที่รับผิดชอบ ให้ติดต่อผู้ดูแลระบบเพื่อตรวจสอบการผูกบัญชี"],
          href: assetsHref,
        },
        {
          id: "registry", title: "ตรวจความครบถ้วนของทะเบียน", action: "เปิดความครบถ้วนของข้อมูล",
          description: "หารายการที่ข้อมูลไม่ครบก่อนประสานหน่วยงานเจ้าของทะเบียน",
          steps: ["เลือกหน่วยงานจากรายการที่บัญชีมีสิทธิ์เห็น", "ตรวจช่องที่ขาดและรายการ Serial Number ซ้ำ", "ใช้เลขทะเบียนอ้างอิง แจ้งหน่วยงานเจ้าของข้อมูลตรวจสอบกับเอกสารต้นทาง"],
          href: links.get("data-quality") ?? null,
        },
        {
          id: "inspection", title: "ติดตามความครอบคลุมการตรวจนับ", action: "เปิดความครอบคลุมการตรวจนับ",
          description: "ดูว่าครุภัณฑ์ของหน่วยงานใดยังไม่ได้ถูกรวมในรอบตรวจนับของปีงบประมาณ",
          steps: ["เลือกปีงบประมาณและหน่วยงานที่ต้องติดตาม", "ตรวจรายการที่ยังไม่อยู่ในรอบ แล้วประสานผู้รับผิดชอบของหน่วยงาน", "หากต้องการดูผลตรวจจริง ให้เปิดรอบจากเมนูตรวจนับทรัพย์สิน การอยู่ในรอบไม่ได้หมายความว่าตรวจเสร็จแล้ว"],
          href: links.has("inspection") ? "/inspection/coverage" : null,
        },
        {
          id: "reports", title: "จัดทำรายงานตามขอบเขตบัญชี", action: "เปิดรายงาน",
          description: "ขอบเขตในหน้ารายงานอาจต่างจากหน้าหน่วยงานในความดูแล จึงควรตรวจตัวกรองก่อนส่งออก",
          steps: ["เลือกมุมมองรายงานและปีงบประมาณตามงานที่ต้องทำ", "ตรวจชื่อหน่วยงานและยอดที่แสดง อย่าใช้ยอดแทนทั้งอำเภอหากรายงานครอบคลุมเพียงหน่วยงานเดียว", "ใช้ปุ่มส่งออกหรือพิมพ์ที่แสดง แล้วตรวจไฟล์ก่อนส่งต่อ"],
          href: links.get("reports") ?? null,
        },
      ]}
    />
  );
}
