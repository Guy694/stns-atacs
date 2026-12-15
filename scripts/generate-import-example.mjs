#!/usr/bin/env node
// สร้างไฟล์ตัวอย่างนำเข้าใน docs/ ใหม่จากคำอธิบายคอลัมน์ (lib/asset-import-columns.ts)
// ให้ตรงกับไฟล์ที่ระบบให้ดาวน์โหลด:  node scripts/generate-import-example.mjs
// tests/asset-import-example.test.mjs จะล้มถ้าไฟล์ใน docs/ ไม่ตรงกับระบบ
import fs from "node:fs";
import { loadTs } from "../tests/helpers/load-ts.mjs";

const { IMPORT_THAI_HEADERS, importTemplateSampleRow } = loadTs("lib/asset-import-columns.ts");
const { toCsv } = loadTs("lib/csv.ts");
const file = new URL("../docs/atacs-assets-import-example.csv", import.meta.url);
fs.writeFileSync(file, toCsv([[...IMPORT_THAI_HEADERS], [...importTemplateSampleRow()]]));
console.log(`เขียน ${file.pathname}`);
