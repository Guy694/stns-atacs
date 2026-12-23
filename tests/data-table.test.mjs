import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const dt = loadTs("lib/data-table.ts");

const rows = [
  { id: 1, search: "รพ.สต.บ้านควน ควนโดน", filter: { district: "ควนโดน", type: "รพ.สต." }, sort: { name: "รพ.สต.บ้านควน", assets: 12 } },
  { id: 2, search: "สสอ.เมืองสตูล เมืองสตูล", filter: { district: "เมืองสตูล", type: "สสอ." }, sort: { name: "สสอ.เมืองสตูล", assets: 3 } },
  { id: 3, search: "รพ.สต.ฉลุง เมืองสตูล", filter: { district: "เมืองสตูล", type: "รพ.สต." }, sort: { name: "รพ.สต.ฉลุง", assets: null } },
];
const ids = (list) => [...list].map((row) => row.id);

test("ค้นหาทุกคำ (ไม่สนตัวพิมพ์/ช่องว่างซ้ำ) และตัวกรองรายคอลัมน์ทำงานร่วมกัน", () => {
  assert.deepEqual(ids(dt.queryRows(rows, { search: "  เมืองสตูล  " })), [2, 3]);
  assert.deepEqual(ids(dt.queryRows(rows, { search: "ฉลุง เมือง" })), [3], "ทุกคำต้องพบ");
  assert.deepEqual(ids(dt.queryRows(rows, { filters: { type: "รพ.สต." } })), [1, 3]);
  assert.deepEqual(ids(dt.queryRows(rows, { search: "เมือง", filters: { type: "รพ.สต." } })), [3]);
  assert.deepEqual(ids(dt.queryRows(rows, { filters: { type: "" } })), [1, 2, 3], "ค่าว่าง = ทั้งหมด");
});

test("เรียงตามค่า sort ของแถว ค่าว่างอยู่ท้ายเสมอ", () => {
  assert.deepEqual(ids(dt.queryRows(rows, { sort: { key: "assets", dir: "desc" } })), [1, 2, 3]);
  assert.deepEqual(ids(dt.queryRows(rows, { sort: { key: "assets", dir: "asc" } })), [2, 1, 3]);
  assert.deepEqual(ids(dt.queryRows(rows, { sort: { key: "name", dir: "asc" } })), [3, 1, 2]);
});

test("ตัวเลือกตัวกรองสร้างจากข้อมูลจริง เรียงตามภาษาไทย ไม่ซ้ำ ไม่มีค่าว่าง", () => {
  assert.deepEqual([...dt.filterOptionsFrom(rows, "district")].map((o) => o.value), ["ควนโดน", "เมืองสตูล"]);
  assert.deepEqual([...dt.filterOptionsFrom([{ filter: { a: "" } }, { filter: {} }], "a")], []);
});

test("CSV มี BOM สำหรับ Excel และ escape เครื่องหมายคำพูด / สูตร", () => {
  const csv = dt.tableCsv(["ชื่อ", "จำนวน"], [["รพ.\"A\"", 3], ["=1+1", null], ["\t=HYPERLINK(1)", "  @x"]]);
  assert.equal(csv, '\uFEFFชื่อ,จำนวน\r\n"รพ.""A""",3\r\n"\'=1+1",\r\n"\'\t=HYPERLINK(1)","\'  @x"');
});

test("จำนวนต่อหน้าที่เลือกได้เหมือน stn-pc-qas", () => {
  assert.deepEqual([...dt.PAGE_SIZE_OPTIONS], [10, 25, 50, 100]);
});
