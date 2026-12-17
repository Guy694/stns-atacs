"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { setBooleanSetting } from "@/lib/app-settings";
import { writeAuditLog } from "@/lib/audit";
import { PROVIDER_ID_SETTING_KEY } from "@/lib/provider-id";

const THAI_D_ENABLED_KEY = "auth.thaid.enabled";

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

export async function updateThaiDLoginToggleAction(formData: FormData) {
  await requireAdmin();

  const shouldEnable = String(formData.get("enabled") ?? "false") === "true";
  await setBooleanSetting(THAI_D_ENABLED_KEY, shouldEnable);

  revalidatePath("/admin/settings/auth");
  revalidatePath("/login");

  const notice = shouldEnable
    ? "เปิดใช้งาน ThaiD login แล้ว"
    : "ปิดใช้งาน ThaiD login แล้ว";
  redirect(`/admin/settings/auth?notice=${encodeURIComponent(notice)}`);
}

export async function updateProviderIdLoginToggleAction(formData: FormData) {
  const user = await requireAdmin();
  const shouldEnable = String(formData.get("enabled") ?? "false") === "true";
  await setBooleanSetting(PROVIDER_ID_SETTING_KEY, shouldEnable);
  await writeAuditLog({
    userId: user.id,
    userName: user.fullName,
    action: "update",
    entity: "app_settings",
    entityId: null,
    summary: `${shouldEnable ? "เปิด" : "ปิด"}การเข้าสู่ระบบด้วย Provider ID`,
  });
  revalidatePath("/admin/settings/auth");
  revalidatePath("/admin/security");
  revalidatePath("/login");
  redirect(`/admin/settings/auth?notice=${encodeURIComponent(shouldEnable ? "เปิดใช้งาน Provider ID login แล้ว" : "ปิดใช้งาน Provider ID login แล้ว")}`);
}
