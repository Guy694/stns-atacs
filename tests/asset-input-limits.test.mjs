import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { parseAssetFields, ASSET_TEXT_LIMITS, PURCHASE_PRICE_MAX } = loadTs("lib/asset-input.ts");

const base = { assetName: "โต๊ะ", assetClass: "Office", moneyInterfaceType: "Interface" };

test("ข้อความยาวเกินขนาดคอลัมน์ในฐานข้อมูลถูกปฏิเสธพร้อมชื่อช่องภาษาไทย ก่อนถึงฐานข้อมูล", () => {
  // ตรงกับ VARCHAR ใน information_assets (database/schema.sql)
  assert.equal(ASSET_TEXT_LIMITS.assetName.max, 255);
  assert.equal(ASSET_TEXT_LIMITS.assetRegistrationNo.max, 100);
  assert.equal(ASSET_TEXT_LIMITS.purchaseOrderNo.max, 100);
  assert.equal(ASSET_TEXT_LIMITS.serialNumber.max, 255);
  assert.throws(() => parseAssetFields({ ...base, assetRegistrationNo: "R".repeat(101) }), /เลขครุภัณฑ์ต้องไม่เกิน 100 ตัวอักษร/);
  assert.throws(() => parseAssetFields({ ...base, assetName: "ก".repeat(256) }), /ชื่อครุภัณฑ์ต้องไม่เกิน 255 ตัวอักษร/);
  assert.throws(() => parseAssetFields({ ...base, purchaseOrderNo: "P".repeat(101) }), /เลขที่สัญญา\/ใบสั่งซื้อต้องไม่เกิน 100 ตัวอักษร/);
  assert.throws(() => parseAssetFields({ ...base, assetClass: "IT", assetCategory: "Hardware", deviceType: "Printer", privateIp: "1".repeat(46) }), /IP ภายในต้องไม่เกิน 45 ตัวอักษร/);
  assert.equal(parseAssetFields({ ...base, assetRegistrationNo: "R".repeat(100) }).assetRegistrationNo, "R".repeat(100));
});

test("ราคาเกิน DECIMAL(15,2) ถูกปฏิเสธในขั้นตรวจสอบ", () => {
  assert.equal(PURCHASE_PRICE_MAX, 9_999_999_999_999.99);
  assert.throws(() => parseAssetFields({ ...base, purchasePrice: "99999999999999999" }), /ราคาที่ได้มาต้องไม่เกิน/);
  assert.equal(parseAssetFields({ ...base, purchasePrice: "9,999,999,999,999.99" }).purchasePrice, 9_999_999_999_999.99);
});

test("ข้อความแจ้งเตือนใช้ชื่อช่องภาษาไทยแทนชื่อคอลัมน์ภาษาอังกฤษ", () => {
  assert.throws(() => parseAssetFields({ ...base, purchaseDate: "31/12/2569" }), /^Error: วันที่ได้มาต้องเป็นวันที่จริงในรูปแบบ YYYY-MM-DD/);
  assert.throws(() => parseAssetFields({ ...base, warrantyEndDate: "2026-02-30" }), /^Error: วันสิ้นสุดการรับประกันต้องเป็นวันที่จริง/);
  assert.throws(() => parseAssetFields({ ...base, assetName: "" }), /^Error: กรุณาระบุชื่อครุภัณฑ์$/);
  assert.throws(() => parseAssetFields({ ...base, assetClass: "IT", assetCategory: "Gadget" }), /^Error: หมวดคอมพิวเตอร์ต้องเป็น Hardware หรือ Software$/);
  assert.throws(() => parseAssetFields({ ...base, assetClass: "IT", assetCategory: "Hardware", deviceType: "Desktop", windowsLicenseStatus: "Free" }), /^Error: สถานะลิขสิทธิ์ Windows ต้องเป็น Genuine หรือ Pirated$/);
});
