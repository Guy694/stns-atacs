import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { normalizeSearch, filterSearchOptions, groupHeaders } = loadTs("lib/search-select.ts");
const plain = (value) => JSON.parse(JSON.stringify(value));

const rows = [
  { value: "1", label: "งานธุรการ", group: "", hint: "" },
  { value: "2", label: "กลุ่มงานบริการด้านปฐมภูมิ", group: "", hint: "ตามทะเบียน" },
  { value: "3", label: "งาน IT / Computer", group: "", hint: "" },
  { value: "4", label: "รพ.สต.บ้านควน", group: "รพ.สต.", hint: "อ.เมืองสตูล" },
];

test("search ignores spaces, dots and letter case (Thai and English)", () => {
  assert.equal(normalizeSearch(" รพ.สต. บ้าน "), "รพสตบ้าน");
  assert.equal(normalizeSearch("IT / Computer"), "it/computer");
});

test("no query: every row, with the empty choice first when there is one", () => {
  assert.deepEqual(plain(filterSearchOptions(rows, "", "ทุกกลุ่มงาน")).map((row) => row.value), ["", "1", "2", "3", "4"]);
  assert.deepEqual(plain(filterSearchOptions(rows, "", undefined)).map((row) => row.value), ["1", "2", "3", "4"]);
});

test("query matches label, hint and group; the empty choice is dropped so Enter picks a real match", () => {
  assert.deepEqual(plain(filterSearchOptions(rows, "ธุรการ", "ทุกกลุ่มงาน")).map((row) => row.value), ["1"]);
  assert.deepEqual(plain(filterSearchOptions(rows, "computer", "ทุกกลุ่มงาน")).map((row) => row.value), ["3"]);
  assert.deepEqual(plain(filterSearchOptions(rows, "รพ สต", undefined)).map((row) => row.value), ["4"]);
  assert.deepEqual(plain(filterSearchOptions(rows, "เมืองสตูล", undefined)).map((row) => row.value), ["4"], "district hint is searchable");
  assert.deepEqual(plain(filterSearchOptions(rows, "ตามทะเบียน", undefined)).map((row) => row.value), ["2"]);
  assert.deepEqual(plain(filterSearchOptions(rows, "ไม่มีแน่นอน", "ทุกกลุ่มงาน")), []);
});

test("a group header appears above the first row of each group only", () => {
  const list = [
    { value: "a", label: "A", group: "สสอ." },
    { value: "b", label: "B", group: "สสอ." },
    { value: "c", label: "C", group: "รพ.สต." },
    { value: "d", label: "D", group: "" },
  ];
  assert.deepEqual(plain(groupHeaders(list)), ["สสอ.", "", "รพ.สต.", ""]);
});
