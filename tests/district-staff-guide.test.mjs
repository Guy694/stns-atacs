import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadTs } from "./helpers/load-ts.mjs";

const { buildNavItems, activeHrefFor } = loadTs("app/_components/nav-items.ts");
const path = "/manuals/district-staff";
const user = { role: "officer", facilityId: 10, facilityTypecode: " สสอ ", managedAssetFacilityIds: [10, 11], fullName: "เจ้าหน้าที่" };
const visibility = { "district-staff-guide": true, "provincial-staff-guide": true, manuals: true, assets: true, "data-quality": true, inspection: true, reports: true };
const permissions = ["assets.view", "inspection.view", "reports.view"];
const nav = (overrides = {}, menuVisibility = visibility) => buildNavItems({ user: { ...user, ...overrides }, menuVisibility, grantedPermissions: permissions });

test("เมนูคู่มือ สสอ. แสดงและ active เฉพาะบัญชีเจ้าหน้าที่ที่สังกัด สสอ.", () => {
  assert.equal(nav().find((item) => item.href === path)?.group, "manuals");
  assert.equal(activeHrefFor(nav(), `${path}/`), path);
  for (const overrides of [{ facilityTypecode: "สสจ." }, { facilityTypecode: "รพ.สต." }, { role: "viewer" }, { facilityId: null }]) {
    assert.equal(nav(overrides).some((item) => item.href === path), false);
  }
  assert.equal(nav({}, { ...visibility, "district-staff-guide": false }).some((item) => item.href === path), false);
});

function page(account, typecode, grantedPermissions = permissions, menuVisibility = visibility) {
  return loadTs("app/(main)/manuals/district-staff/page.tsx", {
    "next/link": ({ children, ...props }) => createElement("a", props, children),
    "next/navigation": { redirect: (target) => { throw new Error(`redirect:${target}`); } },
    "@/lib/auth": { getCurrentUser: async () => account },
    "@/lib/provincial-staff-guide": { getGuideFacility: async () => typecode ? { typecode } : null },
    "@/lib/app-settings": { getMenuVisibility: async () => menuVisibility },
    "@/lib/role-permissions": { listGrantedPermissions: async () => grantedPermissions },
  }).default;
}

test("URL คู่มือ สสอ. ตรวจการเข้าสู่ระบบและประเภทหน่วยงานฝั่งเซิร์ฟเวอร์", async () => {
  await assert.rejects(page(null, null)(), /redirect:\/login$/);
  for (const [account, type] of [[user, null], [user, "สสจ."], [{ ...user, role: "viewer" }, "สสอ."]]) {
    await assert.rejects(page(account, type)(), /redirect:\/manuals$/);
  }
});

test("คู่มือเน้นทะเบียนหน่วยงานในความดูแล และซ่อนปุ่มที่ไม่มีสิทธิ์หรือถูกปิด", async () => {
  const html = renderToStaticMarkup(await page(user, "สสอ.", ["assets.view", "inspection.view"], { ...visibility, "data-quality": false })());
  assert.match(html, /แนะนำการใช้งานสำหรับเจ้าหน้าที่ สสอ\./);
  for (const id of ["facilities", "registry", "inspection", "reports"]) assert.ok(html.includes(`href="#${id}"`));
  assert.ok(html.includes('href="/facilities"'));
  assert.ok(html.includes('href="/inspection/coverage"'));
  assert.ok(!html.includes('href="/data-quality"'));
  assert.ok(!html.includes('href="/reports"'));
  const own = renderToStaticMarkup(await page({ ...user, managedAssetFacilityIds: [10] }, "สสอ.")());
  assert.ok(own.includes('href="/facilities/10"'));
});
