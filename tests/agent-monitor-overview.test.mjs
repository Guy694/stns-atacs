import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

const { healthMix, segmentWidths, healthHeadline } = loadTs("lib/agent-monitor-overview.ts");
const plain = (value) => JSON.parse(JSON.stringify(value));

test("machines are counted once, by their worst problem", () => {
  const rows = [{ worst: "critical" }, { worst: "critical" }, { worst: "warning" }, { worst: "info" }, { worst: null }, { worst: null }];
  assert.deepEqual(plain(healthMix(rows)), { critical: 2, warning: 1, info: 1, ok: 2, total: 6 });
  assert.deepEqual(plain(healthMix([])), { critical: 0, warning: 0, info: 0, ok: 0, total: 0 });
});

test("segment widths add up to 100 and a non-zero segment stays visible", () => {
  assert.deepEqual(plain(segmentWidths([1, 1, 2])), [25, 25, 50]);
  const tiny = segmentWidths([1, 199]);
  assert.ok(tiny[0] >= 2, "1 of 200 is still drawn");
  assert.equal(Math.round(tiny.reduce((a, b) => a + b, 0) * 100) / 100, 100);
  assert.deepEqual(plain(segmentWidths([0, 3, 0])), [0, 100, 0]);
  assert.deepEqual(plain(segmentWidths([0, 0])), [0, 0]);
});

test("headline leads with the most urgent state", () => {
  assert.deepEqual(plain(healthHeadline({ critical: 3, warning: 2, info: 0, ok: 5, total: 10 })), { tone: "danger", count: 3, text: "เครื่องมีปัญหาวิกฤต" });
  assert.deepEqual(plain(healthHeadline({ critical: 0, warning: 2, info: 1, ok: 5, total: 8 })), { tone: "warning", count: 2, text: "เครื่องควรแก้ไข" });
  assert.deepEqual(plain(healthHeadline({ critical: 0, warning: 0, info: 4, ok: 5, total: 9 })), { tone: "success", count: 9, text: "เครื่องไม่มีปัญหาเร่งด่วน" });
  assert.deepEqual(plain(healthHeadline({ critical: 0, warning: 0, info: 0, ok: 0, total: 0 })), { tone: "neutral", count: 0, text: "เครื่อง" });
});
