import { STAFF_TOUR_START_PARAM } from "@/lib/help/staff-tour";
import { withBasePath } from "@/lib/base-path";
import { AppIcon } from "@/app/_components/ui/icon";

export function StaffTourLauncher() {
  return <a href={withBasePath(`/dashboard/?${STAFF_TOUR_START_PARAM}=start`)} className="primary-action mt-4 gap-2"><AppIcon name="clipboard-check" size={16} /> เริ่มแนะนำบนหน้าจริง</a>;
}
