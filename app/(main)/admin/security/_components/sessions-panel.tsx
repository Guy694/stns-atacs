import Link from "next/link";

import { ConfirmSubmitButton } from "@/app/(main)/admin/security/_components/confirm-submit-button";
import { AppIcon } from "@/app/_components/ui/icon";
import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { StatusBadge } from "@/app/_components/ui/status-badge";
import { formatThaiDateTime } from "@/lib/date-format";
import type { ActiveSession } from "@/lib/session-admin";
import { loginMethodLabel, sessionDeviceLabel, sessionStatus } from "@/lib/session-meta";
import type { IpGeoRow } from "@/lib/visitor-log-data";

import { revokeSessionAction, revokeUserSessionsAction } from "../session-actions";
import { IpLocation } from "./ip-location";

const ROLE_LABEL: Record<string, string> = { admin: "ผู้ดูแลระบบ", officer: "เจ้าหน้าที่", viewer: "ผู้ดูข้อมูล" };

const COLUMNS: DataTableColumn[] = [
  { id: "user", header: "ผู้ใช้" },
  { id: "ip", header: "IP / ตำแหน่ง", sortable: false },
  { id: "device", header: "อุปกรณ์ / ช่องทาง" },
  // เรียงตามเวลาใช้งานล่าสุด (ไม่มีให้ใช้เวลาเข้าสู่ระบบ)
  { id: "login", header: "เข้าสู่ระบบ · ใช้งานล่าสุด", label: "ใช้งานล่าสุด", firstDesc: true },
  { id: "actions", header: "จัดการ", align: "right", sortable: false },
];

/** SEC2: who is signed in right now, from where, on what — with force sign-out. */
export function SessionsPanel({
  sessions,
  tracked,
  geo,
  notice,
  error,
  nowMs,
}: {
  sessions: ActiveSession[];
  tracked: boolean;
  geo: Map<string, IpGeoRow>;
  notice: string;
  error: string;
  nowMs: number;
}) {
  const users = new Set(sessions.map((session) => session.userId)).size;
  const activeNow = sessions.filter((session) => sessionStatus(session, nowMs) === "active").length;
  const sessionsPerUser = new Map<number, number>();
  for (const session of sessions) sessionsPerUser.set(session.userId, (sessionsPerUser.get(session.userId) ?? 0) + 1);

  const rows: DataTableRow[] = sessions.map((session) => {
    const status = sessionStatus(session, nowMs);
    const statusLabel = status === "active" ? "กำลังใช้งาน" : "ไม่ได้ใช้งาน";
    const ip = session.lastIp ?? session.ip;
    const role = ROLE_LABEL[session.role] ?? session.role;
    const device = sessionDeviceLabel(session.userAgent);
    const method = loginMethodLabel(session.loginMethod);
    const createdAt = formatThaiDateTime(session.createdAt);
    const lastSeen = session.lastSeenAt ? formatThaiDateTime(session.lastSeenAt) : "—";
    const user = (
      <>
        <p className="font-medium">{session.userName}</p>
        <p className="text-xs text-[var(--muted)]">{[role, session.facilityName].filter(Boolean).join(" · ")}</p>
        {session.isCurrent && <StatusBadge tone="primary" className="mt-1 text-[10px]">เซสชันของคุณ</StatusBadge>}
      </>
    );
    const ipCell = (
      <>
        {ip ? <IpLocation ip={ip} geo={geo.get(ip)} href={`/admin/security/visitors/?ip=${encodeURIComponent(ip)}`} /> : <span className="text-xs text-[var(--muted)]">ไม่ทราบ</span>}
        {session.ip && session.lastIp && session.ip !== session.lastIp && (
          <p className="mt-1 text-[11px] text-[var(--state-warning-fg)]">เปลี่ยน IP ระหว่างใช้งาน (เริ่มที่ {session.ip})</p>
        )}
      </>
    );
    const lastSeenLine = (
      <span className="flex items-center gap-1.5">
        <span className={`h-2 w-2 rounded-full ${status === "active" ? "bg-emerald-500" : "bg-slate-300"}`} aria-hidden="true" />
        {lastSeen}
        <span className="sr-only">{statusLabel}</span>
      </span>
    );
    const actions = (
      <div className="flex flex-col items-end gap-1.5">
        {!session.isCurrent && (
          <form action={revokeSessionAction}>
            <input type="hidden" name="sessionId" value={session.id} />
            <ConfirmSubmitButton
              message={`บังคับออกจากระบบเครื่องนี้ของ ${session.userName}?`}
              className="danger-action action-sm gap-1.5 whitespace-nowrap"
            >
              <AppIcon name="logout" size={14} /> ออกจากระบบเครื่องนี้
            </ConfirmSubmitButton>
          </form>
        )}
        {(sessionsPerUser.get(session.userId) ?? 0) > 1 && (
          <form action={revokeUserSessionsAction}>
            <input type="hidden" name="userId" value={session.userId} />
            <input type="hidden" name="userName" value={session.userName} />
            <ConfirmSubmitButton
              message={`บังคับออกจากระบบทุกเครื่องของ ${session.userName}?${session.isCurrent ? " (เซสชันของคุณเองจะไม่หลุด)" : ""}`}
              className="secondary-action action-sm whitespace-nowrap text-xs"
            >
              ทุกเครื่องของผู้ใช้นี้
            </ConfirmSubmitButton>
          </form>
        )}
      </div>
    );
    return {
      id: session.id,
      search: [session.userName, session.username, role, session.facilityName, device, method, ip, session.ip].filter(Boolean).join(" "),
      filter: { role, method, status: statusLabel },
      sort: { user: session.userName, device, login: session.lastSeenAt ?? session.createdAt },
      csv: [session.userName, role, session.facilityName, device, method, createdAt, lastSeen, statusLabel],
      cells: {
        user,
        ip: ipCell,
        device: (
          <span className="text-xs">
            <span className="block">{device}</span>
            <span className="block text-[var(--muted)]">{method}</span>
          </span>
        ),
        login: (
          <span className="block whitespace-nowrap text-xs tabular-nums">
            <span className="block text-[var(--muted)]">{createdAt}</span>
            <span className="mt-0.5 block">{lastSeenLine}</span>
          </span>
        ),
        actions,
      },
      card: (
        <div className="space-y-2">
          <div className="min-w-0">{user}</div>
          <div className="min-w-0">{ipCell}</div>
          <p className="text-xs text-[var(--muted)]">{device} · {method}</p>
          <div className="text-xs tabular-nums">
            <p className="text-[var(--muted)]">เข้าสู่ระบบ {createdAt}</p>
            <div className="mt-0.5">{lastSeenLine}</div>
          </div>
          {actions}
        </div>
      ),
    };
  });

  return (
    <section id="sessions" aria-labelledby="sessions-heading" className="glass-panel scroll-mt-24 overflow-hidden rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-3">
        <div>
          <h2 id="sessions-heading" className="flex items-center gap-2 text-base font-semibold">
            <AppIcon name="users" size={18} className="text-[var(--primary)]" /> ผู้ที่เข้าสู่ระบบอยู่ตอนนี้
          </h2>
          <p className="text-xs text-[var(--muted)]">
            {users.toLocaleString("th-TH")} คน · {sessions.length.toLocaleString("th-TH")} เซสชัน · ใช้งานใน 5 นาทีล่าสุด {activeNow.toLocaleString("th-TH")} เซสชัน
          </p>
        </div>
        <Link href="/admin/security/?type=login_succeeded&days=30" className="secondary-action action-sm gap-1.5">
          <AppIcon name="history" size={15} /> ประวัติการเข้าสู่ระบบ
        </Link>
      </div>

      {notice && <p role="status" className="mx-5 mt-3 rounded-xl border border-[var(--state-success-border)] bg-[var(--state-success-bg)] px-4 py-2.5 text-sm text-[var(--state-success-fg)]">{notice}</p>}
      {error && <p role="alert" className="mx-5 mt-3 rounded-xl border border-[var(--state-danger-border)] bg-[var(--state-danger-bg)] px-4 py-2.5 text-sm text-[var(--state-danger-fg)]">{error}</p>}
      {!tracked && (
        <p className="mx-5 mt-3 rounded-xl border border-[var(--state-info-border)] bg-[var(--state-info-bg)] px-4 py-2.5 text-sm text-[var(--state-info-fg)]">
          ยังไม่ได้บันทึก IP และอุปกรณ์ของเซสชัน — รัน <code>database/add_session_metadata.sql</code> แล้วข้อมูลจะเริ่มเก็บตั้งแต่การเข้าสู่ระบบครั้งถัดไป
        </p>
      )}

      {sessions.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-[var(--muted)]">ไม่มีผู้ที่เข้าสู่ระบบอยู่</p>
      ) : (
        <DataTable
          verticalAlign="top"
          caption="ผู้ที่เข้าสู่ระบบอยู่ตอนนี้"
          columns={COLUMNS}
          rows={rows}
          searchPlaceholder="ค้นหาชื่อผู้ใช้ หน่วยงาน อุปกรณ์ หรือ IP"
          filters={[
            { id: "role", label: "บทบาท" },
            { id: "method", label: "ช่องทางเข้าสู่ระบบ" },
            { id: "status", label: "สถานะการใช้งาน" },
          ]}
          csvName="เซสชันที่เข้าสู่ระบบ-ATACS"
          csvHeaders={["ผู้ใช้", "บทบาท", "หน่วยงาน", "อุปกรณ์", "ช่องทาง", "เข้าสู่ระบบ", "ใช้งานล่าสุด", "สถานะ"]}
          emptyText="ไม่พบเซสชันตามเงื่อนไข"
          bare
          className="mt-3 border-t border-[var(--line)]"
        />
      )}
      <p className="border-t border-[var(--line)] px-5 py-2.5 text-xs text-[var(--muted)]">
        ผู้ที่ถูกบังคับออกจะหลุดเมื่อกดหน้าถัดไป · เซสชันหมดอายุเองเมื่อไม่ใช้งาน {Number(process.env.AUTH_IDLE_TIMEOUT_MINUTES ?? 15).toLocaleString("th-TH")} นาที · ทุกครั้งบันทึกใน Audit Log และแจ้ง Telegram
      </p>
    </section>
  );
}
