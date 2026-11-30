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
  assert.equal(staffTour({ ...context, user: { ...user, role: "viewer" } }), null);
  assert.equal(staffTour({ ...context, menuVisibility: { ...menuVisibility, "provincial-staff-guide": false } }), null);
});

test("สถานะคู่มือแยกบัญชีและสังกัด และตรวจเส้นทางตรงขั้นตอน", () => {
  assert.notEqual(tourStorageKey(1, "district"), tourStorageKey(2, "district"));
  assert.notEqual(tourStorageKey(1, "district"), tourStorageKey(1, "provincial"));
  assert.ok(tourPathMatches("/inspection/coverage/", "/inspection/coverage"));
  assert.ok(!tourPathMatches("/inspection/coverage/other", "/inspection/coverage"));
});

test("ผู้ดูแลที่สังกัด สสอ. เริ่มดูทะเบียนจากหน่วยงานของตน ไม่ใช่ทะเบียนรวม", () => {
  const admin = staffTour({ ...context, user: { ...user, role: "admin", facilityTypecode: "สสอ." } });
  assert.equal(admin.steps.find((step) => step.target === "registry")?.href, "/facilities/65");
  const noAssets = staffTour({ ...context, menuVisibility: { ...menuVisibility, assets: false }, user: { ...user, role: "admin", facilityTypecode: "สสอ." } });
  assert.equal(noAssets.steps.some((step) => step.target === "registry"), false);
});

test("เปิดตัวกรองหรือเลือกหน่วยงานแล้วกลับมาที่ขั้นเดิม โดยไม่คืนขั้นที่หายไป", () => {
  const tour = staffTour({ ...context, user: { ...user, facilityTypecode: "สสอ.", managedAssetFacilityIds: [65, 70] } });
  assert.equal(resumeStaffTourIndex(tour.steps, "/facilities", "/facilities/70/"), 1);
  assert.equal(resumeStaffTourIndex(tour.steps, "/data-quality", "/data-quality/"), 2);
  assert.equal(resumeStaffTourIndex(tour.steps, "/facilities", "/facilities/add/"), null);
  assert.equal(resumeStaffTourIndex(tour.steps, "/reports", "/reports/"), null);
});
