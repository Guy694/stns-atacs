# เข้าสู่ระบบด้วย Provider ID (Health ID กระทรวงสาธารณสุข)

## เป้าหมาย
เพิ่ม Provider ID เป็นอีกช่องทางเข้าสู่ระบบ ATACS คู่กับ Username/Password, ThaiD และ Google ไม่ใช่การแทนที่

## คำตัดสินของผู้ใช้ (2026-11-30)
- ใช้ credentials ชุด **PRD** ที่มีอยู่แล้ว
- บัญชีเดิม: **เข้าด้วย Provider ID ครั้งแรก แล้วยืนยันด้วยวิธีเดิมหนึ่งครั้ง (แบบ Google)**
- Provider ID ที่ยังไม่ผูกบัญชี: **พาไปลงทะเบียน (ชื่อเติมให้) แล้วรอผู้ดูแลอนุมัติ**

## พฤติกรรม
1. ปุ่ม "เข้าสู่ระบบด้วย Provider ID" → Health ID `/oauth/redirect` (state cookie 10 นาที)
2. Callback แลก code → Health ID token → Provider ID token → profile ฝั่งเซิร์ฟเวอร์เท่านั้น
3. ระบุบัญชีด้วย `provider_id_hash = HMAC(PROVIDER_ID_BINDING_KEY, "provider-id:<env>:<account_id>")` ไม่เก็บ token, เลขบัตร หรือ hash_cid
4. พบบัญชี: รออนุมัติ → `/pending-approval`; ใช้งานได้ → สร้างเซสชัน `providerid`
5. ไม่พบบัญชี: เก็บ claim ที่ลงลายมือชื่อ 10 นาที แล้วกลับหน้า login พร้อมทางเลือก
   - มีบัญชีแล้ว: เข้าสู่ระบบด้วยวิธีเดิม 1 ครั้ง ระบบผูกให้ **เมื่อชื่อ-นามสกุลจาก Provider ID ตรงกับบัญชี** (กันเครื่องใช้ร่วมกันผูกผิดคน) ไม่ตรง = ไม่ผูก บันทึก security event และแจ้งในหน้าโปรไฟล์
   - ยังไม่มีบัญชี: ลงทะเบียน ชื่อเติมให้ เลือกหน่วยงาน/ตำแหน่ง รอผู้ดูแลอนุมัติ ไม่ให้สิทธิ์จากข้อมูลภายนอก
6. ไม่ขึ้นกับสวิตช์ Password login (เหมือน ThaiD/Google) และนับเป็นช่องทางภายนอกในตัวกันล็อกทุกคนออก

## การตั้งค่า
`PROVIDER_ID_ENABLED=1`, `PROVIDER_ID_ENV=prd|uat`, `HEALTH_ID_CLIENT_ID/SECRET`, `PROVIDER_ID_CLIENT_ID/SECRET_KEY`, `PROVIDER_ID_BINDING_KEY` (≥32 ตัว แยกจาก AUTH_SECRET ห้ามเปลี่ยนหลังใช้งาน) และ `PROVIDER_ID_REDIRECT_URI` (ไม่บังคับ) ค่า callback: `https://stn.moph.go.th/stns-atacs/api/auth/provider-id/callback/` ต้องลงทะเบียนกับ Health ID
Migration: `database/add_provider_id_auth.sql` (รันซ้ำได้)

## นอกขอบเขต
ปุ่มยกเลิกการผูกในโปรไฟล์, เชื่อมจากหน้าโปรไฟล์โดยตรง, ใช้ข้อมูลสังกัดจาก Provider ID กำหนดหน่วยงาน/สิทธิ์
