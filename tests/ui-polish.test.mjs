import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const menu = loadTs("lib/menu.ts");
const nav = loadTs("app/_components/nav-items.ts", {}, { Array, Object, String });
const listView = loadTs("lib/asset-list-view.ts");

test("U2: งานประจำอยู่ก่อน ส่วนผู้ดูแลระบบอยู่ท้ายและพับได้", () => {
  assert.deepEqual([...menu.APP_MENU_GROUPS.map((group) => group.key)], ["overview", "assets", "reports", "manuals", "system"]);
  const system = menu.APP_MENU_GROUPS.find((group) => group.key === "system");
  assert.equal(system.collapsible, true);
  assert.ok(menu.APP_MENU_GROUPS.filter((group) => group.key !== "system").every((group) => !group.collapsible));
});

test("U1: หัวแถบบนแสดงกลุ่ม › ชื่อหน้าของเมนูที่ตรงที่สุด", () => {
  const items = [
    { key: "assets", href: "/assets", label: "รายการทรัพย์สิน", icon: "package", group: "overview" },
    { key: "admin-settings", href: "/admin/settings", label: "ตั้งค่าระบบ", icon: "settings", group: "system" },
    { key: "work-groups", href: "/admin/settings/work-groups", label: "กลุ่มงาน", icon: "users", group: "system" },
  ];
  assert.deepEqual({ ...nav.pageHeading(items, "/assets/12/") }, { section: "เมนูหลัก", title: "รายการทรัพย์สิน" });
  assert.deepEqual({ ...nav.pageHeading(items, "/admin/settings/work-groups/") }, { section: "ระบบและความปลอดภัย", title: "กลุ่มงาน" });
  assert.deepEqual({ ...nav.pageHeading(items, "/profile/") }, { section: "บัญชีของฉัน", title: "โปรไฟล์ของฉัน" });
  assert.equal(nav.pageHeading(items, "/somewhere/"), null);
});

test("A4: ประเภทย่อยไม่แสดงคำว่า ทะเบียนทรัพย์สิน ซ้ำ", () => {
  assert.equal(listView.assetTypeDetail({ assetClass: "IT", deviceType: "Notebook", assetGroup: "Hardware" }), "Notebook");
  assert.equal(listView.assetTypeDetail({ assetClass: "IT", deviceType: "", assetGroup: "Hardware" }), "Hardware");
  assert.equal(listView.assetTypeDetail({ assetClass: "Vehicle", deviceType: "", assetGroup: "Hardware" }), "");
  assert.equal(listView.assetTypeDetail({ assetClass: "Office", deviceType: "โต๊ะทำงาน", assetGroup: "" }), "โต๊ะทำงาน");
});

test("A3: ซ่อนคอลัมน์ IP / MA เมื่อทั้งหน้าว่าง และเพิ่มราคา / ประเภทเงิน", () => {
  const empty = [{ privateIp: "", maintenanceEndDate: null, purchasePrice: null, moneyInterfaceType: "" }];
  assert.deepEqual({ ...listView.assetListColumns(empty, { canViewIp: true }) }, { ip: false, ma: false, price: true, money: true });
  const rows = [{ privateIp: "10.0.0.1", maintenanceEndDate: "2027-01-01", purchasePrice: 1, moneyInterfaceType: "Interface" }];
  assert.deepEqual({ ...listView.assetListColumns(rows, { canViewIp: true }) }, { ip: true, ma: true, price: true, money: true });
  assert.equal(listView.assetListColumns(rows, { canViewIp: false }).ip, false, "ไม่มีสิทธิ์ดู IP");
  assert.equal(listView.moneyTypeLabel("NonInterface"), "Non-Interface");
  assert.equal(listView.moneyTypeLabel("Interface"), "Interface");
  assert.equal(listView.moneyTypeLabel(""), "ยังไม่ระบุ");
});
