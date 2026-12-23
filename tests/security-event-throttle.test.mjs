import assert from "node:assert/strict";
import test from "node:test";

import { loadTs } from "./helpers/load-ts.mjs";

test("S7: เหตุการณ์ซ้ำจาก IP เดียวถูกจำกัดการบันทึก ไม่ให้ยิงถล่มฐานข้อมูล/แจ้งเตือน", async () => {
  let inserts = 0;
  const { recordSecurityEvent, SECURITY_EVENT_RECORD_LIMIT } = loadTs("lib/security.ts", {
    "server-only": {},
    "@/lib/mysql": {
      executeStatement: async () => { inserts += 1; },
      selectRows: async () => [{ total: 1 }],
    },
    "@/lib/telegram": { notifyTelegramSafe: async () => {} },
  }, { process, Date, Map, Number, Math, String });
  for (let i = 0; i < SECURITY_EVENT_RECORD_LIMIT + 25; i += 1) {
    await recordSecurityEvent({ eventType: "agent_missing_credentials", ipAddress: "203.0.113.9", path: "/api/agent/report" });
  }
  assert.equal(inserts, SECURITY_EVENT_RECORD_LIMIT);
  await recordSecurityEvent({ eventType: "agent_missing_credentials", ipAddress: "203.0.113.10", path: "/api/agent/report" });
  assert.equal(inserts, SECURITY_EVENT_RECORD_LIMIT + 1, "IP อื่นยังบันทึกได้");
});
