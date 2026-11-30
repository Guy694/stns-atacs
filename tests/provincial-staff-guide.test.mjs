import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { loadTs } from "./helpers/load-ts.mjs";

const { buildNavItems, activeHrefFor } = loadTs("app/_components/nav-items.ts");
const guide = "/manuals/provincial-staff";
const visibility = { manuals: true, "provincial-staff-guide": true, reports: true, "agent-monitor": true, inspection: true, "data-quality": true };
const staff = { role: "officer", fullName: "เจ้าหน้าที่", facilityId: 123, facilityTypecode: "สสจ." };

test("คู่มือ สสจ. อยู่ใต้กลุ่มคู่มือ และเป็นเมนูที่ active เมื่อเปิดหน้าย่อย", () => {
  const items = buildNavItems({ user: staff, menuVisibility: visibility, grantedPermissions: [] });
  assert.equal(items.find((item) => item.href === guide)?.group, "manuals");
  assert.equal(activeHrefFor(items, `${guide}/`), guide);
});

test("คู่มือ สสจ. ไม่แสดงสำหรับหน่วยงานอื่น ผู้ดูข้อมูล หรือบัญชีไม่ผูกหน่วยงาน", () => {
  for (const user of [{ ...staff, facilityTypecode: "สสอ." }, { ...staff, role: "viewer" }, { ...staff, facilityId: null }, { ...staff, facilityTypecode: undefined }]) {
    assert.equal(buildNavItems({ user, menuVisibility: visibility, grantedPermissions: [] }).some((item) => item.href === guide), false);
  }
});

test("ตัวเลือกซ่อนเมนูคู่มือ สสจ. ไม่กระทบคู่มือทั่วไป", () => {
  const items = buildNavItems({ user: staff, menuVisibility: { ...visibility, "provincial-staff-guide": false }, grantedPermissions: [] });
  assert.deepEqual(Array.from(items, (item) => item.href), ["/manuals"]);
});

test("ปุ่มเปิดงานเคารพสิทธิ์และการแสดงเมนูเดิม", () => {
  const { getProvincialGuideTasks } = loadTs("lib/provincial-staff-guide-tasks.ts");
  const tasks = getProvincialGuideTasks({ user: staff, menuVisibility: { ...visibility, "agent-monitor": false }, grantedPermissions: ["assets.view", "agent.manage", "inspection.view"] });
  assert.deepEqual(Array.from(tasks.filter((task) => task.href), (task) => task.href), ["/data-quality", "/inspection/coverage"]);
  assert.equal(tasks.length, 4);
});

function guidePage(user, typecode, permissions = []) {
  return loadTs("app/(main)/manuals/provincial-staff/page.tsx", {
    "next/link": ({ children, ...props }) => createElement("a", props, children),
    "next/navigation": { redirect: (path) => { throw new Error(`redirect:${path}`); } },
    "@/lib/auth": { getCurrentUser: async () => user },
    "@/lib/provincial-staff-guide": { getGuideFacility: async () => typecode ? { typecode } : null },
    "@/lib/app-settings": { getMenuVisibility: async () => visibility },
    "@/lib/role-permissions": { listGrantedPermissions: async () => permissions },
  }).default;
}

test("การเปิด URL โดยตรงยังต้องเข้าสู่ระบบและสังกัด สสจ.", async () => {
  await assert.rejects(guidePage(null, null)(), /redirect:\/login$/);
  for (const [user, typecode] of [[staff, "สสอ."], [staff, null], [{ ...staff, role: "viewer" }, "สสจ."]]) {
    await assert.rejects(guidePage(user, typecode)(), /redirect:\/manuals$/);
  }
});

test("หน้าคู่มือแสดงสารบัญสี่งานและเปิดได้เฉพาะงานที่บัญชีมีสิทธิ์", async () => {
  const page = await guidePage(staff, "สสจ.", ["reports.view"])();
  const html = renderToStaticMarkup(page);
  for (const id of ["registry", "inspection", "computer-health", "reports"]) {
    assert.ok(html.includes(`href="#${id}"`));
    assert.ok(html.includes(`id="${id}"`));
  }
  assert.ok(html.includes('href="/reports"'));
  assert.ok(!html.includes('href="/agent-monitor"'));
  assert.ok(html.includes("เมนูนี้ไม่พร้อมใช้งานสำหรับบัญชีของคุณ"));
});
