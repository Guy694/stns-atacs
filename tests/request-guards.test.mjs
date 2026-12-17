import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { isCrossSiteRequest } = loadTs("lib/request-guards.ts", {}, { Headers });

test("POST ที่ใช้ cookie รับเฉพาะคำขอจากหน้าเว็บของระบบเอง", () => {
  const h = (init) => new Headers(init);
  assert.equal(isCrossSiteRequest(h({ "sec-fetch-site": "same-origin" })), false);
  assert.equal(isCrossSiteRequest(h({ "sec-fetch-site": "none" })), false, "พิมพ์ URL เอง/บุ๊กมาร์ก");
  assert.equal(isCrossSiteRequest(h({ "sec-fetch-site": "cross-site" })), true);
  assert.equal(isCrossSiteRequest(h({ "sec-fetch-site": "same-site" })), true, "แอปอื่นบนโดเมนเดียวกัน");
  // เบราว์เซอร์เก่าไม่มี sec-fetch-site: ใช้ Origin เทียบกับ Host
  assert.equal(isCrossSiteRequest(h({ origin: "https://stn.moph.go.th", host: "stn.moph.go.th" })), false);
  assert.equal(isCrossSiteRequest(h({ origin: "https://evil.test", host: "stn.moph.go.th" })), true);
  assert.equal(isCrossSiteRequest(h({ origin: "null", host: "stn.moph.go.th" })), true);
  assert.equal(isCrossSiteRequest(h({})), false, "ไม่มีข้อมูล (เช่น curl/สคริปต์) ให้ด่านสิทธิ์ตามปกติจัดการ");
});
