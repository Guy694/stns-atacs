import "server-only";

import { getBooleanSetting } from "@/lib/app-settings";
import { providerIdConfig, providerLoginAvailable, PROVIDER_ID_SETTING_KEY } from "@/lib/provider-id";

/**
 * สถานะ Provider ID ที่ใช้จริง = ตั้งค่าเซิร์ฟเวอร์ครบ (env) และผู้ดูแลเปิดไว้ (app_settings)
 * ใช้ทั้งหน้า login, authorize และ callback (ผู้ดูแลอาจปิดระหว่างที่ผู้ใช้กำลังยืนยันตัวตน)
 */
export async function getProviderIdLoginConfig(origin = "") {
  const config = providerIdConfig(process.env, origin);
  const enabledByAdmin = await getBooleanSetting(PROVIDER_ID_SETTING_KEY, true).catch(() => true);
  return providerLoginAvailable(config, enabledByAdmin);
}

export async function getProviderIdAdminStatus() {
  const config = providerIdConfig(process.env);
  const enabledByAdmin = await getBooleanSetting(PROVIDER_ID_SETTING_KEY, true).catch(() => true);
  return { configured: config.enabled, configReason: config.reason, enabledByAdmin, environment: config.environment, effective: config.enabled && enabledByAdmin };
}
