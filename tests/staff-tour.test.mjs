import test from "node:test";
import assert from "node:assert/strict";
import { loadTs } from "./helpers/load-ts.mjs";

const { staffTour, tourStorageKey, tourPathMatches, resumeStaffTourIndex } = loadTs("lib/help/staff-tour.ts");
const user = { fullName: "QA", role: "officer", facilityId: 65, managedAssetFacilityIds: [65], facilityTypecode: "สสจ." };
const menuVisibility = { "provincial-staff-guide": true, "district-staff-guide": true, inspection: true, "agent-monitor": true, reports: false, "data-quality": true, assets: true };
const context = { user, menuVisibility, grantedPermissions: ["assets.view", "inspection.view", "reports.view"] };

test("เลือกขั้นตอนตามสังกัด สิทธิ์ และเมนูที่เปิด", () => {
  const provincial = staffTour(context);
  assert.equal(provincial.audience, "provincial");
  assert.deepEqual(Array.from(provincial.steps, (step) => step.href), ["/dashboard", "/data-quality", "/inspection/coverage"]);
  const district = staffTour({ ...context, user: { ...user, facilityTypecode: "สสอ.", managedAssetFacilityIds: [65, 70] } });
  assert.equal(district.audience, "district");
  assert.deepEqual(Array.from(district.steps, (step) => step.href), ["/dashboard", "/facilities", "/data-quality", "/inspection/coverage"]);
  // ปิดเมนูคู่มือ สสจ. แล้วยังได้ขั้นตอนพื้นฐานของเจ้าหน้าที่ ไม่ใช่ไม่มีคำแนะนำเลย
  assert.equal(staffTour({ ...context, menuVisibility: { ...menuVisibility, "provincial-staff-guide": false } }).audience, "officer");
});

test("สถานะคู่มือแยกบัญชีและสังกัด และตรวจเส้นทางตรงขั้นตอน", () => {
  assert.notEqual(tourStorageKey(1, "district"), tourStorageKey(2, "district"));
  assert.notEqual(tourStorageKey(1, "district"), tourStorageKey(1, "provincial"));
  assert.ok(tourPathMatches("/inspection/coverage/", "/inspection/coverage"));
  assert.ok(!tourPathMatches("/inspection/coverage/other", "/inspection/coverage"));
});

const everyMenu = { ...menuVisibility, reports: true, scan: true, repairs: true, loans: true, transfer: true, "agent-download": true, "admin-users": true, "admin-security": true, "admin-settings": true, "admin-audit": true, manuals: true };
const allPermissions = ["assets.view", "inspection.view", "reports.view", "repairs.view", "loans.view", "transfer.manage", "agent.manage", "users.manage", "permissions.manage", "audit.view"];
const hrefs = (tour) => Array.from(tour.steps, (step) => step.href);

test("ผู้ดูแลระบบได้ขั้นตอนดูแลระบบ ไม่ว่าจะสังกัดหน่วยงานใด", () => {
  const admin = staffTour({ user: { ...user, role: "admin", facilityTypecode: "สสอ." }, menuVisibility: everyMenu, grantedPermissions: allPermissions });
  assert.equal(admin.audience, "admin");
  assert.deepEqual(hrefs(admin), ["/dashboard", "/admin/users", "/admin/security", "/admin/settings", "/admin/audit", "/reports", "/profile"]);
  const limited = staffTour({ user: { ...user, role: "admin" }, menuVisibility: { ...everyMenu, "admin-security": false }, grantedPermissions: ["users.manage"] });
  assert.deepEqual(hrefs(limited), ["/dashboard", "/admin/users", "/profile"]);
});

test("เจ้าหน้าที่หน่วยบริการได้ขั้นตอนงานประจำของหน่วยงานตนเองตามสิทธิ์", () => {
  const officer = staffTour({ user: { ...user, facilityTypecode: "รพ.สต." }, menuVisibility: everyMenu, grantedPermissions: allPermissions });
  assert.equal(officer.audience, "officer");
  assert.deepEqual(hrefs(officer), ["/dashboard", "/facilities/65", "/scan", "/inspection", "/repairs", "/loans", "/transfer", "/agent-download", "/profile"]);
  const minimal = staffTour({ user: { ...user, facilityTypecode: "รพ.สต." }, menuVisibility: everyMenu, grantedPermissions: [] });
  assert.deepEqual(hrefs(minimal), ["/dashboard", "/profile"]);
});

test("ผู้ดูข้อมูลได้ขั้นตอนอ่านอย่างเดียว ไม่มีงานบันทึก", () => {
  const viewer = staffTour({ user: { ...user, role: "viewer", facilityTypecode: "รพ.สต." }, menuVisibility: everyMenu, grantedPermissions: allPermissions });
  assert.equal(viewer.audience, "viewer");
  assert.deepEqual(hrefs(viewer), ["/dashboard", "/assets", "/reports", "/profile"]);
});

test("ขั้นตอนของแต่ละกลุ่มมีคำอธิบายให้ทำตามได้ทุกขั้น", () => {
  for (const role of ["admin", "officer", "viewer"]) {
    const tour = staffTour({ user: { ...user, role, facilityTypecode: "รพ.สต." }, menuVisibility: everyMenu, grantedPermissions: allPermissions });
    for (const step of tour.steps) {
      assert.ok(step.title.length > 3, `${role} ${step.href}`);
      assert.ok(step.instructions.length >= 1 && step.instructions.every((line) => line.length > 10), `${role} ${step.href}`);
    }
    assert.equal(new Set(hrefs(tour)).size, tour.steps.length, `${role} duplicate step`);
  }
  assert.notEqual(tourStorageKey(1, "admin"), tourStorageKey(1, "officer"));
});

test("เปิดตัวกรองหรือเลือกหน่วยงานแล้วกลับมาที่ขั้นเดิม โดยไม่คืนขั้นที่หายไป", () => {
  const tour = staffTour({ ...context, user: { ...user, facilityTypecode: "สสอ.", managedAssetFacilityIds: [65, 70] } });
  assert.equal(resumeStaffTourIndex(tour.steps, "/facilities", "/facilities/70/"), 1);
  assert.equal(resumeStaffTourIndex(tour.steps, "/data-quality", "/data-quality/"), 2);
  assert.equal(resumeStaffTourIndex(tour.steps, "/facilities", "/facilities/add/"), null);
  assert.equal(resumeStaffTourIndex(tour.steps, "/reports", "/reports/"), null);
});

test("ผู้มีสิทธิ์เพิ่มทรัพย์สินได้ขั้นตอนคู่มือเพิ่มครุภัณฑ์ต่อจากทะเบียน", () => {
  const officer = staffTour({ user: { ...user, facilityTypecode: "รพ.สต." }, menuVisibility: everyMenu, grantedPermissions: [...allPermissions, "assets.create"] });
  assert.deepEqual(hrefs(officer).slice(0, 4), ["/dashboard", "/facilities/65", "/assets/add-guide", "/scan"]);
  const admin = staffTour({ user: { ...user, role: "admin" }, menuVisibility: everyMenu, grantedPermissions: [...allPermissions, "assets.create"] });
  assert.ok(hrefs(admin).includes("/assets/add-guide"));
  const viewer = staffTour({ user: { ...user, role: "viewer", facilityTypecode: "รพ.สต." }, menuVisibility: everyMenu, grantedPermissions: [...allPermissions, "assets.create"] });
  assert.ok(!hrefs(viewer).includes("/assets/add-guide"));
});
