import "server-only";

import { notifyTelegramSafe } from "@/lib/telegram";
import { recordSecurityEvent } from "@/lib/security";

export type ProviderIdLinkResult = "linked" | "name_mismatch" | "taken" | null;

const EVENTS = {
  linked: ["providerid_linked", "ผูก Provider ID กับบัญชีแล้ว"],
  name_mismatch: ["providerid_link_name_mismatch", "ไม่ผูก Provider ID: ชื่อ-นามสกุลไม่ตรงกับบัญชี"],
  taken: ["providerid_link_taken", "ไม่ผูก Provider ID: ผูกกับบัญชีอื่นอยู่แล้ว"],
} as const;

/** บันทึกผลการผูก Provider ID หลังเข้าสู่ระบบด้วยวิธีเดิม แล้วคืนหน้าที่ควรพาไปแจ้งผล (null = ไม่มีคำขอผูก) */
export async function reportProviderIdLink(result: ProviderIdLinkResult, context: { user: string; ip: string; path: string; method: string }) {
  if (!result) return null;
  const [eventType, detail] = EVENTS[result];
  await recordSecurityEvent({ eventType, ipAddress: context.ip, identity: context.user, path: context.path, detail: `${detail} (ยืนยันด้วย ${context.method})`, skipBurstAlert: true });
  await notifyTelegramSafe({
    category: "security",
    title: result === "linked" ? "ผูก Provider ID กับบัญชีแล้ว" : "ผูก Provider ID ไม่สำเร็จ",
    throttle: false,
    details: { ผู้ใช้: context.user, ผล: detail, ยืนยันด้วย: context.method, IP: context.ip },
  });
  return `/profile/?providerid=${result}`;
}
