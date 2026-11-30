import { redirect } from "next/navigation";

import { isProvincialStaff } from "@/app/_components/nav-items";
import { getMenuVisibility } from "@/lib/app-settings";
import { getCurrentUser } from "@/lib/auth";
import { getGuideFacility } from "@/lib/provincial-staff-guide";
import { getProvincialGuideTasks } from "@/lib/provincial-staff-guide-tasks";
import { listGrantedPermissions } from "@/lib/role-permissions";

import { StaffGuide } from "../_components/staff-guide";

export const metadata = { title: "แนะนำการใช้งานสำหรับเจ้าหน้าที่ สสจ. | ATACS" };

export default async function ProvincialStaffGuidePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "viewer") redirect("/manuals");

  const facility = await getGuideFacility(user.facilityId);
  const navUser = { ...user, facilityTypecode: facility?.typecode };
  if (!isProvincialStaff(navUser)) redirect("/manuals");

  const [grantedPermissions, menuVisibility] = await Promise.all([listGrantedPermissions(user.role), getMenuVisibility()]);
  const tasks = getProvincialGuideTasks({ user: navUser, grantedPermissions, menuVisibility });

  return <StaffGuide title="แนะนำการใช้งานสำหรับเจ้าหน้าที่ สสจ." intro="เลือกงานที่ต้องการ อ่านขั้นตอนสั้น ๆ แล้วเปิดหน้าที่เกี่ยวข้องได้เลย ข้อมูลที่เห็นขึ้นอยู่กับหน่วยงานและสิทธิ์ของบัญชี" tasks={tasks} showTour={menuVisibility["provincial-staff-guide"]} />;
}
