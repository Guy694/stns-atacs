// การผูก Provider ID กับบัญชีเดิม: ผู้ใช้ยืนยัน Provider ID ก่อน แล้วเข้าสู่ระบบด้วยวิธีเดิมของบัญชี 1 ครั้ง
// ผูกเฉพาะเมื่อชื่อ-นามสกุลจาก Provider ID ตรงกับบัญชี เพื่อกันการผูกผิดคนบนเครื่องที่ใช้ร่วมกัน

type Claim = { provider: string; firstName?: string; lastName?: string } | null | undefined;
type Account = { first_name: string | null; last_name: string | null };

const compact = (value: string | null | undefined) => (value ?? "").normalize("NFC").replace(/[\s\u200b\u00a0]+/g, "").toLowerCase();

export function providerIdLinkForLogin(claim: Claim, account: Account): "link" | "name_mismatch" | null {
  if (!claim || claim.provider !== "providerid") return null;
  const claimed = compact(`${claim.firstName ?? ""}${claim.lastName ?? ""}`);
  const own = compact(`${account.first_name ?? ""}${account.last_name ?? ""}`);
  return claimed && own && claimed === own ? "link" : "name_mismatch";
}
