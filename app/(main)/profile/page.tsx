import { redirect } from "next/navigation";

import { AppIcon } from "@/app/_components/ui/icon";
import { SubmitButton } from "@/app/_components/ui/submit-button";
import { getCurrentUser } from "@/lib/auth";
import { formatThaiDateTime } from "@/lib/date-format";
import { selectRows } from "@/lib/mysql";
import type { RowDataPacket } from "mysql2/promise";
import { listAllFacilitiesForSelect } from "@/lib/assets";
import { ProfileForm } from "./_components/profile-form";
import { ChangePasswordForm } from "./_components/change-password-form";
import { FacilityForm } from "./_components/facility-form";
import { MySessions } from "./_components/my-sessions";
import { unlinkProviderIdAction } from "./actions";
import { listActiveSessions } from "@/lib/session-admin";

type UserDetailRow = RowDataPacket & {
  has_provider_id?: number;
  full_name: string;
  officer_position: string | null;
  email: string | null;
  username: string | null;
  thaid_cid: string | null;
  role: "admin" | "officer";
  created_at: Date | string;
  last_login_at: Date | string | null;
  password_hash: string | null;
};

function formatDate(v: Date | string | null) {
  if (!v) return "–";
  return formatThaiDateTime(v);
}

export default async function ProfilePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  let detail: UserDetailRow | null = null;

  try {
    const rows = await selectRows<UserDetailRow>(
      "SELECT TRIM(CONCAT(first_name, ' ', last_name)) AS full_name, officer_position, email, username, thaid_cid, role, created_at, last_login_at, password_hash FROM users WHERE id = ? LIMIT 1",
      [user.id]
    );
    detail = rows[0] ?? null;
  } catch {
    /* fallback to session data */
  }
  if (detail) {
    // แยก query: ฐานข้อมูลที่ยังไม่รัน add_provider_id_auth.sql ยังแสดงโปรไฟล์ได้ตามเดิม
    detail.has_provider_id = await selectRows<RowDataPacket & { linked: number }>("SELECT provider_id_hash IS NOT NULL AS linked FROM users WHERE id = ? LIMIT 1", [user.id])
      .then((rows) => Number(rows[0]?.linked ?? 0))
      .catch(() => 0);
  }

  const hasPassword = !!detail?.password_hash;
  const hasThaiD = !!detail?.thaid_cid;
  const hasProviderId = !!detail?.has_provider_id;

  type FacilityOption = { id: number; facility_name: string; district_name: string | null };
  let facilities: FacilityOption[] = [];
  if (user.role === "officer") {
    try {
      facilities = await listAllFacilitiesForSelect(user.facilityId ? { facilityId: Number(user.facilityId) } : undefined);
    } catch { /* ignore */ }
  }

  const params = await searchParams;
  const sessionNotice = typeof params.notice === "string" ? params.notice.slice(0, 200) : "";
  const providerIdNotice = ({
    linked: ["success", "ผูก Provider ID กับบัญชีนี้แล้ว ครั้งต่อไปเข้าสู่ระบบด้วย Provider ID ได้ทันที"],
    name_mismatch: ["warning", "ยังไม่ได้ผูก Provider ID เพราะชื่อ-นามสกุลจาก Provider ID ไม่ตรงกับบัญชีนี้ กรุณาแก้ชื่อในโปรไฟล์ให้ตรงแล้วลองใหม่ หรือติดต่อผู้ดูแลระบบ"],
    taken: ["warning", "ยังไม่ได้ผูก Provider ID เพราะ Provider ID นี้ผูกกับบัญชีอื่นอยู่แล้ว กรุณาติดต่อผู้ดูแลระบบ"],
    unlinked: ["success", "ยกเลิกการผูก Provider ID แล้ว ครั้งต่อไปเข้าสู่ระบบด้วยวิธีอื่น"],
    unlink_blocked: ["warning", "ยกเลิกการผูก Provider ID ไม่ได้ เพราะบัญชีนี้ไม่มีวิธีเข้าสู่ระบบอื่นที่ใช้ได้ (ตั้งรหัสผ่านหรือผูก ThaiD/Google ก่อน)"],
    not_linked: ["warning", "บัญชีนี้ยังไม่ได้ผูก Provider ID"],
  } as Record<string, [string, string]>)[typeof params.providerid === "string" ? params.providerid : ""];
  const mySessions = await listActiveSessions({ userId: user.id }).catch(() => ({ sessions: [], tracked: false }));

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">

      {providerIdNotice ? (
        <div role={providerIdNotice[0] === "warning" ? "alert" : "status"} className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm ${providerIdNotice[0] === "warning" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
          <AppIcon name={providerIdNotice[0] === "warning" ? "warning" : "check"} className="mt-0.5 h-4 w-4 shrink-0" /><span>{providerIdNotice[1]}</span>
        </div>
      ) : null}

      {/* Header */}
      <div data-staff-tour="profile" className="glass-panel overflow-hidden rounded-2xl">
        <div className="bg-[linear-gradient(135deg,#0a4f47,#0d6f63)] px-6 py-7 text-white sm:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20 text-2xl font-semibold">
              {user.fullName.charAt(0)}
            </div>
            <div>
              <p className="text-xl font-semibold">{user.fullName}</p>
              {detail?.officer_position && <p className="mt-0.5 text-sm text-white/75">{detail.officer_position}</p>}
              <div className="mt-1 flex items-center gap-2">
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs">{user.role}</span>
                {hasThaiD && <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs">ThaiD</span>}
                {hasProviderId && <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs">Provider ID</span>}
                {hasPassword && <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-xs">ชื่อผู้ใช้</span>}
              </div>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-black/6 sm:grid-cols-4">
          {[
            { label: "Email", value: detail?.email ?? user.email ?? "–" },
            { label: "Username", value: detail?.username ?? "–" },
            { label: "สมัครเมื่อ", value: formatDate(detail?.created_at ?? null) },
            { label: "เข้าใช้งานล่าสุด", value: formatDate(detail?.last_login_at ?? null) },
          ].map((item) => (
            <div key={item.label} className="px-4 py-3">
              <p className="text-xs text-[var(--muted)]">{item.label}</p>
              <p className="mt-0.5 truncate text-sm font-medium">{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Edit profile */}
      <ProfileForm
        currentFullName={detail?.full_name ?? user.fullName}
        currentEmail={detail?.email ?? user.email ?? ""}
      />

      {/* Facility selection — officer only */}
      {user.role === "officer" && (
        <FacilityForm
          currentFacilityId={user.facilityId ?? null}
          facilities={facilities}
        />
      )}

      {hasProviderId && (
        <section className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
          <div>
            <h2 className="text-base font-semibold">Provider ID (Health ID)</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">บัญชีนี้ผูกกับ Provider ID แล้ว ยกเลิกได้เมื่อยังมีวิธีเข้าสู่ระบบอื่น (รหัสผ่าน ThaiD หรือ Google)</p>
          </div>
          <form action={unlinkProviderIdAction}>
            <SubmitButton pendingText="กำลังยกเลิก…" className="secondary-action">ยกเลิกการผูก Provider ID</SubmitButton>
          </form>
        </section>
      )}

      <div data-staff-tour="profile-sessions">
        <MySessions sessions={mySessions.sessions} notice={sessionNotice} />
      </div>

      {/* Change password */}
      {hasPassword ? (
        <ChangePasswordForm />
      ) : (
        <div className="glass-panel rounded-2xl p-5 text-sm text-[var(--muted)]">
          บัญชีนี้ใช้การยืนยันตัวตนผ่าน ThaiD เท่านั้น ไม่มีรหัสผ่าน
          กรุณาติดต่อผู้ดูแลระบบหากต้องการเพิ่มการเข้าสู่ระบบแบบ Username/Password
        </div>
      )}
    </div>
  );
}
