import "server-only";

import type { RowDataPacket } from "mysql2/promise";

import { executeStatement, selectRows } from "@/lib/mysql";
import { notifyTelegramSafe } from "@/lib/telegram";

type SecurityEventInput = {
  eventType: string;
  ipAddress?: string | null;
  identity?: string | null;
  path?: string | null;
  detail?: string | null;
  /** เหตุการณ์ปกติ (เช่น เข้าสู่ระบบสำเร็จ) ที่บันทึกไว้เพื่ออ้างอิง ไม่ต้องแจ้งเตือนเมื่อเกิดถี่ */
  skipBurstAlert?: boolean;
};

type CountRow = RowDataPacket & {
  total: number;
};

import { normalizeIp } from "@/lib/request-ip";
import { consumeRateLimit } from "@/lib/rate-limit";

export { readRequestIp } from "@/lib/request-ip";

/** S7: บันทึกเหตุการณ์ชนิดเดียวกันจาก IP เดียวได้ไม่เกินจำนวนนี้ต่อ 10 นาที (เกินแล้วไม่เขียนฐานข้อมูล/ไม่แจ้งเตือนซ้ำ) */
export const SECURITY_EVENT_RECORD_LIMIT = 60;
const SECURITY_EVENT_RECORD_WINDOW_MS = 10 * 60_000;

export async function recordSecurityEvent(input: SecurityEventInput) {
  const ipAddress = normalizeIp(input.ipAddress);
  if (!consumeRateLimit(`security-event:${input.eventType}:${ipAddress ?? "-"}`, SECURITY_EVENT_RECORD_LIMIT, SECURITY_EVENT_RECORD_WINDOW_MS).allowed) return;
  const configuredWindow = Number(process.env.SECURITY_ALERT_WINDOW_MINUTES ?? 10);
  const configuredThreshold = Number(process.env.SECURITY_ALERT_THRESHOLD ?? 5);
  const windowMinutes = Number.isFinite(configuredWindow) ? Math.max(1, Math.floor(configuredWindow)) : 10;
  const threshold = Number.isFinite(configuredThreshold) ? Math.max(2, Math.floor(configuredThreshold)) : 5;
  const eventType = input.eventType.slice(0, 100);

  try {
    await executeStatement(
      `INSERT INTO security_events (event_type, ip_address, identity_value, request_path, detail)
       VALUES (?, ?, ?, ?, ?)`,
      [
        eventType,
        ipAddress,
        input.identity?.slice(0, 255) || null,
        input.path?.slice(0, 255) || null,
        input.detail?.slice(0, 1000) || null,
      ]
    );

    const rows = await selectRows<CountRow>(
      `SELECT COUNT(*) AS total
       FROM security_events
       WHERE event_type = ?
         AND ip_address = ?
         AND created_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [eventType, ipAddress, windowMinutes]
    );
    const total = Number(rows[0]?.total ?? 0);

    if (total >= threshold && !input.skipBurstAlert) {
      const bucket = Math.floor(Date.now() / (windowMinutes * 60 * 1000));
      await notifyTelegramSafe({
        category: "security",
        title: "ตรวจพบพฤติกรรมผิดปกติซ้ำจาก IP เดียวกัน",
        eventKey: `security-burst:${eventType}:${ipAddress}:${bucket}`,
        details: {
          เหตุการณ์: eventType,
          IP: ipAddress,
          จำนวนครั้ง: `${total} ครั้ง ภายใน ${windowMinutes} นาที`,
          บัญชีหรือข้อมูลอ้างอิง: input.identity,
          เส้นทาง: input.path,
          รายละเอียดล่าสุด: input.detail,
        },
      });
    }

    return { recorded: true, total, suspicious: total >= threshold };
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown";
    console.error(`Security event recording failed (${reason})`);
    return { recorded: false, total: 0, suspicious: false };
  }
}

/** จำนวนเหตุการณ์ที่กำหนดจาก IP เดียวในช่วงเวลาล่าสุด (ใช้จำกัดการลองซ้ำ เช่น callback ของ Provider ID) */
export async function countRecentSecurityEventsByIp(ipAddress: string | null | undefined, eventTypes: readonly string[], minutes: number) {
  const ip = normalizeIp(ipAddress);
  if (!ip || eventTypes.length === 0) return 0;
  try {
    const rows = await selectRows<CountRow>(
      `SELECT COUNT(*) AS total FROM security_events
       WHERE ip_address = ? AND event_type IN (?) AND created_at >= DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [ip, [...eventTypes], Math.max(1, Math.floor(minutes))]
    );
    return Number(rows[0]?.total ?? 0);
  } catch {
    return 0;
  }
}
