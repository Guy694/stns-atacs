import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { IMPORT_THAI_HEADERS, importTemplateSampleRow, normalizeImportRows } = loadTs("lib/asset-import-columns.ts");
const { toCsv } = loadTs("lib/csv.ts");

test("ไฟล์ตัวอย่างใน docs/ ตรงกับไฟล์ต้นแบบที่ระบบให้ดาวน์โหลด (หัวคอลัมน์ไทย + แถวตัวอย่าง)", () => {
  const actual = fs.readFileSync(new URL("../docs/atacs-assets-import-example.csv", import.meta.url), "utf8");
  const expected = toCsv([[...IMPORT_THAI_HEADERS], [...importTemplateSampleRow()]]);
  assert.equal(actual, expected, "รัน node scripts/generate-import-example.mjs เพื่อสร้างไฟล์ใหม่");
});

test("แถวตัวอย่างอ่านกลับเป็นรหัสคอลัมน์ได้ครบ และกรอกช่องจำเป็นแล้ว", () => {
  const headers = [...IMPORT_THAI_HEADERS];
  const sample = [...importTemplateSampleRow()];
  const [row] = normalizeImportRows([Object.fromEntries(headers.map((header, index) => [header, sample[index]]))]).rows;
  assert.ok(row.asset_name);
  assert.ok(row.money_interface_type);
  assert.equal(row.work_group_id, "");
});
