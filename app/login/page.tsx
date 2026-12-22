import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { loginWithPasswordAction, registerOfficerWithPasswordAction } from "@/app/auth/actions";
import { countAssets, listAllFacilitiesForSelect } from "@/lib/assets";
import { FacilitySelect } from "@/app/_components/ui/facility-select";
import { AppIcon } from "@/app/_components/ui/icon";
import { APP_NAME, APP_SCOPE } from "@/lib/app-brand";
import { getCurrentUser, getPendingRegistrationClaim } from "@/lib/auth";
import { getProviderIdLoginConfig } from "@/lib/provider-id-status";
import { withBasePath } from "@/lib/base-path";
import { safeNextPath } from "@/lib/input-guards";
import { getGoogleAuthStatus } from "@/lib/google-auth";
import { getPasswordLoginState } from "@/lib/password-login";
import { getThaiIdStatus } from "@/lib/thaiid";
import { SubmitButton } from "@/app/_components/ui/submit-button";

/** ภาพคอลัมน์ขวาของหน้าเข้าสู่ระบบ (จอใหญ่) — เปลี่ยนเป็นภาพหน่วยบริการเมื่อได้ภาพจริง */
const AUTH_PANEL_IMAGE = "/backdrops/it-storage.webp";

type LoginPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readQueryValue(value: string | string[] | undefined) {
  if (!value) return "";
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = safeNextPath(readQueryValue(params.next));
  const user = await getCurrentUser();
  if (user) redirect(nextPath);

  const error = readQueryValue(params.error);
  const notice = readQueryValue(params.notice);
  const isThaiDTab = readQueryValue(params.thaid) === "1";
  const isOfficerRegistration = readQueryValue(params.register) === "1";
  const thaiIdStatus = await getThaiIdStatus();
  const googleAuthStatus = getGoogleAuthStatus();
  const providerIdEnabled = (await getProviderIdLoginConfig()).enabled;
  const hasAltLogin = thaiIdStatus.enabled || googleAuthStatus.enabled || providerIdEnabled;
  // ยืนยัน Provider ID แล้วแต่ยังไม่ผูกบัญชี: ให้เลือกเข้าสู่ระบบด้วยวิธีเดิมเพื่อผูก หรือสมัครใหม่
  const claim = await getPendingRegistrationClaim();
  const providerIdClaim = claim?.provider === "providerid" ? claim : null;
  // all = ฟอร์มปกติ · admin-only = ฟอร์มยังอยู่ (ผู้ดูแลระบบ) พร้อมคำอธิบาย · off = ไม่มีฟอร์มรหัสผ่าน
  const passwordMode = (await getPasswordLoginState()).mode;
  const facilities = isOfficerRegistration ? await listAllFacilitiesForSelect() : [];
  // A4: test accounts are shown only when explicitly enabled (never by default on a dev or staging server).
  // A3: real figures instead of fixed marketing numbers; the strip is hidden if they cannot be read.
  const loginStats = await Promise.all([listAllFacilitiesForSelect(), countAssets()])
    .then(([allFacilities, assetCount]) => ({
      facilities: allFacilities.length.toLocaleString("th-TH"),
      assets: assetCount.toLocaleString("th-TH"),
      districts: new Set(allFacilities.map((facility) => facility.district_name).filter(Boolean)).size.toLocaleString("th-TH"),
    }))
    .catch(() => null);
  const showTestCredentials = process.env.NODE_ENV !== "production" && process.env.SHOW_TEST_ACCOUNTS === "1";

  return (
    <div data-auth-layout className="relative isolate flex min-h-screen flex-col items-center justify-center px-3 py-6 sm:px-6 lg:px-10 lg:py-12">
      {/* แบบเดียวกับ stn-pc-qas: พื้นหลังไล่สีเต็มจอ + การ์ดขาวใบใหญ่ มุมโค้งใหญ่บนซ้าย/ล่างขวา
          ซ้าย = ฟอร์ม · ขวา = ภาพจางเข้าหาฟอร์ม (เฉพาะจอใหญ่) */}
      <div aria-hidden="true" className="atacs-auth-backdrop" />

      <div
        data-auth-card
        className="grid w-full max-w-[1240px] overflow-hidden rounded-tl-[48px] rounded-tr-xl rounded-br-[48px] rounded-bl-xl bg-white shadow-[0_24px_60px_-24px_rgba(15,63,107,0.38)] ring-1 ring-black/5 sm:rounded-tl-[72px] sm:rounded-br-[72px] lg:min-h-[640px] lg:grid-cols-2 lg:rounded-tl-[100px] lg:rounded-br-[100px]"
      >
      {/* ── คอลัมน์ฟอร์ม ─────────────────────────────────────────────── */}
      <main id="main" className="flex flex-col px-5 py-7 sm:px-10 sm:py-10 lg:px-12 lg:py-12">
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Image src={withBasePath("/logo.png")} alt="ATACS Satun Logo" width={48} height={48} className="h-12 w-12 object-contain" />
            <div>
              <p className="font-bold leading-tight" style={{ color: "var(--foreground)" }}>ATACS Satun</p>
              <p className="text-xs" style={{ color: "var(--muted)" }}>{APP_NAME} · {APP_SCOPE}</p>
            </div>
          </div>
          <Link href="/" className="shrink-0 whitespace-nowrap text-sm font-medium text-[var(--accent-strong)] underline underline-offset-4 lg:hidden">หน้าแรก</Link>
        </div>

        <div data-auth-form className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center">
          {/* Heading */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold" style={{ color: "var(--foreground)" }}>
              {isOfficerRegistration ? "ลงทะเบียนเจ้าหน้าที่" : "เข้าสู่ระบบ"}
            </h1>
            <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
              {isOfficerRegistration
                ? "กรอกข้อมูลให้ครบถ้วน จากนั้นรอผู้ดูแลระบบอนุมัติการเข้าใช้งาน"
                : ""}
            </p>
          </div>

          {/* Alerts */}
          {notice && (
            <div className="mb-5 rounded-2xl px-4 py-3 text-sm text-[var(--state-info-fg)] bg-[var(--state-info-bg)] border border-[var(--state-info-border)] flex items-start gap-2">
              <AppIcon name="check" className="mt-0.5 h-4 w-4 shrink-0" /><span>{notice}</span>
            </div>
          )}
          {error && (
            <div className="mb-5 rounded-2xl px-4 py-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 flex items-start gap-2">
              <AppIcon name="warning" className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
            </div>
          )}

          {/* Card */}
          <div className="space-y-5">

            {isOfficerRegistration ? (
              <>
                <div className="rounded-2xl border border-[var(--state-info-border)] bg-[var(--state-info-bg)] px-4 py-3 text-sm text-[var(--state-info-fg)]">
                  แบบฟอร์มนี้สำหรับเจ้าหน้าที่หน่วยบริการ บัญชีจะยังเข้าใช้งานไม่ได้จนกว่าแอดมินอนุมัติ
                </div>
                <form action={registerOfficerWithPasswordAction} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="registerFirstName" className="text-sm font-semibold">ชื่อ</label>
                      <input
                        id="registerFirstName"
                        name="firstName"
                        type="text"
                        autoComplete="given-name"
                        required
                        className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)]"
                        style={{ borderColor: "var(--line)" }}
                        placeholder="ชื่อจริง"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="registerLastName" className="text-sm font-semibold">นามสกุล</label>
                      <input
                        id="registerLastName"
                        name="lastName"
                        type="text"
                        autoComplete="family-name"
                        required
                        className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)]"
                        style={{ borderColor: "var(--line)" }}
                        placeholder="นามสกุล"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="registerEmail" className="text-sm font-semibold">อีเมล</label>
                    <input
                      id="registerEmail"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)]"
                      style={{ borderColor: "var(--line)" }}
                      placeholder="name@example.go.th"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="registerOfficerPosition" className="text-sm font-semibold">ตำแหน่งเจ้าหน้าที่</label>
                    <input
                      id="registerOfficerPosition"
                      name="officerPosition"
                      type="text"
                      required
                      minLength={2}
                      maxLength={150}
                      className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)]"
                      style={{ borderColor: "var(--line)" }}
                      placeholder="เช่น นักวิชาการคอมพิวเตอร์"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="registerFacility" className="text-sm font-semibold">หน่วยงานที่สังกัด</label>
                    <FacilitySelect
                      id="registerFacility"
                      name="facilityId"
                      required
                      className="[&_input]:min-h-12 [&_input]:rounded-2xl [&_input]:text-sm"
                      facilities={facilities.map((facility) => ({
                        id: facility.id,
                        name: facility.facility_name,
                        typecode: facility.typecode,
                        districtName: facility.district_name ? `อ.${facility.district_name}` : "",
                      }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="registerUsername" className="text-sm font-semibold">ชื่อผู้ใช้</label>
                    <input
                      id="registerUsername"
                      name="username"
                      type="text"
                      autoComplete="username"
                      required
                      minLength={4}
                      maxLength={50}
                      pattern="[a-zA-Z0-9._-]+"
                      className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)]"
                      style={{ borderColor: "var(--line)" }}
                      placeholder="เช่น somchai.j"
                    />
                    <p className="text-xs text-[var(--muted)]">ใช้ตัวอักษรอังกฤษ ตัวเลข จุด ขีดกลาง หรือขีดล่าง</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="registerPassword" className="text-sm font-semibold">รหัสผ่าน</label>
                      <input
                        id="registerPassword"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={10}
                        className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)]"
                        style={{ borderColor: "var(--line)" }}
                        placeholder="อย่างน้อย 10 ตัว"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="registerConfirmPassword" className="text-sm font-semibold">ยืนยันรหัสผ่าน</label>
                      <input
                        id="registerConfirmPassword"
                        name="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={10}
                        className="w-full rounded-2xl border px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)]"
                        style={{ borderColor: "var(--line)" }}
                        placeholder="กรอกซ้ำอีกครั้ง"
                      />
                    </div>
                  </div>
                  <SubmitButton pendingText="กำลังส่งคำขอ…"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-strong)] py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-[#125b86] disabled:opacity-60"
                  >
                    <AppIcon name="check" className="h-4 w-4" /> ส่งคำขอลงทะเบียน
                  </SubmitButton>
                </form>
                <div className="text-center">
                  <Link href="/login" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--accent-strong)] hover:underline">
                    <AppIcon name="arrow-left" className="h-4 w-4" /> กลับหน้าเข้าสู่ระบบ
                  </Link>
                </div>
              </>
            ) : isThaiDTab && thaiIdStatus.enabled ? (
              <>
                <div className="flex items-center gap-3 p-3 rounded-2xl"
                  style={{ background: "var(--primary-soft)" }}>
                  <AppIcon name="shield" aria-hidden="true" className="h-7 w-7 shrink-0 text-[var(--primary)]" />
                  <p className="text-sm" style={{ color: "var(--muted)" }}>
                    ยืนยันตัวตนด้วย ThaiD หากยังไม่มีบัญชีจะพาไปสมัครสมาชิกอัตโนมัติ
                  </p>
                </div>
                <>
                  <a
                    href={withBasePath("/api/auth/thaiid/authorize/")}
                    className="flex items-center justify-center gap-2 w-full rounded-2xl bg-[var(--accent-strong)] py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-[#125b86]"
                  >
                    <AppIcon name="shield" className="h-4 w-4" /> ดำเนินการผ่าน ThaiD
                  </a>
                  <p className="text-xs text-center" style={{ color: "var(--muted)" }}>
                    หากไม่พบข้อมูลผู้ใช้งาน ระบบจะพาไปหน้าสมัครสมาชิกอัตโนมัติ
                  </p>
                </>
                
              </>
            ) : (
              <>
                {providerIdClaim ? (
                  <div className="space-y-2 rounded-2xl border border-[var(--state-info-border)] bg-[var(--state-info-bg)] px-4 py-3 text-sm text-[var(--state-info-fg)]">
                    <p className="font-semibold">ยืนยัน Provider ID ของ {providerIdClaim.displayName} แล้ว แต่ยังไม่ได้ผูกกับบัญชี ATACS</p>
                    <p><b>มีบัญชีอยู่แล้วไม่ต้องลงทะเบียนใหม่</b> — กด ThaiD หรือกรอกชื่อผู้ใช้ด้านล่าง 1 ครั้งภายใน 10 นาที ระบบจะผูก Provider ID กับบัญชีเดิมให้ (ชื่อ-นามสกุลต้องตรงกับบัญชี) ครั้งต่อไปกด Provider ID ได้ทันที</p>
                    <Link href="/register" className="inline-flex min-h-11 items-center gap-1.5 font-semibold underline">
                      <AppIcon name="user" className="h-4 w-4" /> ยังไม่มีบัญชี — ลงทะเบียนด้วย Provider ID
                    </Link>
                  </div>
                ) : null}
                {hasAltLogin ? (
                  <div className="space-y-3">
                    {providerIdEnabled ? (
                      <a
                        href={withBasePath(`/api/auth/provider-id/authorize/${nextPath !== "/" ? `?next=${encodeURIComponent(nextPath)}` : ""}`)}
                        aria-label="เข้าสู่ระบบด้วย Provider ID"
                        title="เข้าสู่ระบบด้วย Provider ID"
                        style={{ backgroundImage: `url(${withBasePath("/provider-id-logo.webp")})` }}
                        className="block h-14 w-full rounded-2xl border border-[var(--primary-soft-strong)] bg-white bg-contain bg-center bg-no-repeat transition-[background-color,box-shadow] duration-200 hover:bg-[var(--primary-soft)] hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                      >
                        <span className="sr-only">เข้าสู่ระบบด้วย Provider ID</span>
                      </a>
                    ) : null}

                    {/* ThaiD button */}
                    {thaiIdStatus.enabled ? (
                      <Link
                        href={`/login?thaid=1${nextPath !== "/" ? `&next=${encodeURIComponent(nextPath)}` : ""}`}
                        className="flex items-center justify-center gap-2 w-full rounded-2xl border border-[var(--primary-soft-strong)] bg-white py-3 text-sm font-bold text-[var(--accent-strong)] transition-colors duration-200 hover:bg-[var(--primary-soft)]"
                      >
                        <Image src={withBasePath("/thaid.png")} alt="ThaiD" width={32} height={32} className="h-8 w-8 rounded-full" /> เข้าสู่ระบบด้วย ThaiD
                      </Link>
                    ) : null}

                    {googleAuthStatus.enabled ? (
                      <a
                        href={withBasePath(`/api/auth/google/authorize/${nextPath !== "/" ? `?next=${encodeURIComponent(nextPath)}` : ""}`)}
                        className="flex items-center justify-center gap-3 w-full rounded-2xl border border-stone-300 bg-white py-3 text-sm font-bold text-stone-700 transition-colors duration-200 hover:bg-stone-50"
                      >
                        <span className="text-lg font-bold text-blue-600">G</span>
                        เข้าสู่ระบบด้วย Gmail
                      </a>
                    ) : null}
                  </div>
                ) : null}

                {hasAltLogin && passwordMode !== "off" ? (
                  <div className="flex items-center gap-3 text-xs" style={{ color: "var(--muted)" }}>
                    <span className="h-px flex-1" style={{ background: "var(--line)" }} /> หรือใช้ชื่อผู้ใช้และรหัสผ่าน <span className="h-px flex-1" style={{ background: "var(--line)" }} />
                  </div>
                ) : null}

                {passwordMode === "admin-only" && (
                  <p className="rounded-2xl border border-[var(--state-info-border)] bg-[var(--state-info-bg)] px-4 py-3 text-sm text-[var(--state-info-fg)]">
                    เจ้าหน้าที่กรุณาเข้าสู่ระบบด้วย ThaiD{googleAuthStatus.enabled ? " หรือ Google" : ""}{providerIdEnabled ? " หรือ Provider ID" : ""} — Username/Password ใช้ได้เฉพาะผู้ดูแลระบบ
                  </p>
                )}
                {passwordMode !== "off" && (
                <form action={loginWithPasswordAction} className="space-y-4">
                  <input type="hidden" name="next" value={nextPath} />
                  <div className="space-y-1.5">
                    <label htmlFor="username" className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                      Username
                    </label>
                    <div className="relative">
                      <AppIcon name="users" aria-hidden="true" className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]" />
                      <input
                        id="username"
                        name="username"
                        type="text"
                        autoComplete="username"
                        required
                        className="w-full rounded-2xl border pl-11 pr-4 py-3 text-sm outline-none transition"
                        style={{ borderColor: "var(--line)", color: "var(--foreground)" }}
                        placeholder="ชื่อผู้ใช้งาน"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="password" className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
                      รหัสผ่าน
                    </label>
                    <div className="relative">
                      <AppIcon name="key" aria-hidden="true" className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]" />
                      <input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        required
                        className="w-full rounded-2xl border pl-11 pr-4 py-3 text-sm outline-none transition"
                        style={{ borderColor: "var(--line)", color: "var(--foreground)" }}
                        placeholder="••••••••"
                      />
                    </div>
                  </div>
                  <SubmitButton pendingText="กำลังเข้าสู่ระบบ…"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-strong)] py-3 text-sm font-bold text-white transition-colors duration-200 hover:bg-[#125b86] disabled:opacity-60"
                  >
                    <AppIcon name="key" className="h-4 w-4" /> เข้าสู่ระบบ
                  </SubmitButton>
                </form>
                )}

                {showTestCredentials ? (
                  <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
                    <p className="font-semibold">บัญชีทดสอบ (สำหรับ Development)</p>
                    <p className="mt-2">ใช้บัญชีจาก <code className="rounded bg-white px-1.5 py-0.5">database/seed_users.sql</code> ที่สร้างด้วย <code className="rounded bg-white px-1.5 py-0.5">node scripts/generate-seed-users.mjs</code> (รหัสผ่านสุ่ม อยู่ในคอมเมนต์ของไฟล์)</p>
                  </div>
                ) : null}


                {/* <p className="text-xs text-center" style={{ color: "var(--muted)" }}>
                  หากอีเมล Google ยังไม่มีในระบบ ระบบจะพาไปลงทะเบียนและรอแอดมินอนุมัติ
                </p> */}

                <Link
                  href={`/login?register=1${nextPath !== "/" ? `&next=${encodeURIComponent(nextPath)}` : ""}`}
                  className="flex items-center justify-center gap-2 w-full rounded-2xl border border-[var(--primary-soft-strong)] bg-[var(--primary-soft)] py-3 text-sm font-bold text-[var(--primary-text)] transition-colors duration-200 hover:bg-[var(--primary-soft-strong)]"
                >
                  <AppIcon name="user" className="h-4 w-4" /> ลงทะเบียนเจ้าหน้าที่ใหม่
                </Link>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="mt-6 text-center text-sm" style={{ color: "var(--muted)" }}>
            <Link href="/" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-[var(--accent-strong)] hover:underline">
              <AppIcon name="arrow-left" className="h-4 w-4" /> กลับหน้าข้อมูลสาธารณะ
            </Link>
          </div>
        </div>
      </main>

      {/* ── คอลัมน์ภาพ (จอใหญ่) — ภาพจางเข้าหาฟอร์มด้วย gradient สีขาว ─────────── */}
      <aside className="relative isolate hidden overflow-hidden lg:flex lg:flex-col lg:justify-start lg:p-12 lg:pl-16">
        <div aria-hidden="true" className="absolute inset-0 -z-20 bg-cover bg-center" style={{ backgroundImage: `url(${withBasePath(AUTH_PANEL_IMAGE)})` }} />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#fff_0%,rgba(255,255,255,0.92)_22%,rgba(255,255,255,0.35)_60%,rgba(255,255,255,0)_100%),linear-gradient(180deg,rgba(255,255,255,0.95)_0%,rgba(255,255,255,0.55)_45%,rgba(255,255,255,0)_75%)]" />
        <p className="inline-flex w-fit items-center rounded-full bg-[#0f3f6b] px-4 py-1.5 text-sm font-medium text-white shadow-sm">สำนักงานสาธารณสุขจังหวัดสตูล</p>
        <h2 className="mt-4 max-w-lg text-[2rem] font-semibold leading-snug text-[#0f3f6b]">
          ระบบทะเบียนทรัพย์สินและครุภัณฑ์
          <br />
          จังหวัดสตูล (ATACS)
        </h2>
        <ul className="mt-6 max-w-md space-y-3 text-[0.95rem]" style={{ color: "var(--foreground)" }}>
          <li className="flex gap-3"><AppIcon name="clipboard-check" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-strong)]" />ทะเบียนครุภัณฑ์ ตรวจนับ ซ่อม โอนย้าย และจำหน่ายในที่เดียว</li>
          <li className="flex gap-3"><AppIcon name="file-text" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-strong)]" />รายงานค่าเสื่อมราคาและรายงานประจำเดือน Excel / PDF</li>
          <li className="flex gap-3"><AppIcon name="shield" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-strong)]" />ยืนยันตัวตนด้วย Provider ID / ThaiD และบันทึกการเข้าใช้งานเพื่อความปลอดภัย</li>
        </ul>
        {/* Stats strip */}
        {loginStats && (
        <div className="mt-auto grid max-w-md grid-cols-3 gap-3">
          {[
            { label: "หน่วยบริการ", value: loginStats.facilities },
            { label: "ทรัพย์สิน", value: loginStats.assets },
            { label: "อำเภอ", value: loginStats.districts },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-white/85 p-3 text-center shadow-sm ring-1 ring-black/5 backdrop-blur">
              <p className="text-2xl font-bold text-[#0f3f6b]">{s.value}</p>
              <p className="mt-0.5 text-xs text-[#33536f]">{s.label}</p>
            </div>
          ))}
        </div>
        )}

      </aside>
      </div>
    </div>
  );
}
