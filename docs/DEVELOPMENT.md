# พัฒนา ATACS ต่อบนเครื่องใหม่

คู่มือนี้ใช้ตั้งเครื่องพัฒนาใหม่ให้ทำงานต่อจาก `main` ได้ทันที
repo นี้เป็น **public** อย่าใส่รหัสผ่าน คีย์ ที่อยู่ server หรือข้อมูลจริงลงในไฟล์ที่ commit

## 1. สิ่งที่ต้องมี

| เครื่องมือ | รุ่น | หมายเหตุ |
|---|---|---|
| Node.js | 24 ขึ้นไป (`.nvmrc`) | production ใช้ `node:24-trixie-slim` |
| Docker Desktop | ล่าสุด | ใช้รัน MySQL 8.4 บนเครื่อง |
| Git | ล่าสุด | |

## 2. ดึงโค้ดและติดตั้ง

```bash
git clone https://github.com/Guy694/stns-atacs.git
cd stns-atacs
npm ci
cp .env.example .env.local      # แล้วเติมค่าตามคอมเมนต์ในไฟล์
openssl rand -hex 32            # ใช้สร้าง AUTH_SECRET / THAID_CID_HASH_KEY / THAID_CID_ENCRYPTION_KEY
```

## 3. ตั้งฐานข้อมูล

```bash
# MySQL 8.4 บนเครื่อง (เปลี่ยนรหัสผ่านให้ตรงกับ MYSQL_PASSWORD ใน .env.local)
docker run -d --name atacs-db -p 127.0.0.1:3306:3306 \
  -e MYSQL_ROOT_PASSWORD=devpass -e MYSQL_DATABASE=stn_atacs mysql:8.4 \
  --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci

# 1) โครงสร้างล่าสุดทั้งหมด (ตรงกับ production)
docker exec -i atacs-db mysql -uroot -pdevpass stn_atacs < database/schema.sql

# 2) รายชื่อหน่วยบริการ จ.สตูล (เฉพาะคำสั่ง INSERT เพราะ schema.sql สร้างตารางแล้ว)
awk '/^INSERT INTO `health_facilities`/{p=1} p{print} p&&/;[[:space:]]*$/{exit}' database/health_facilities.sql \
  | docker exec -i atacs-db mysql -uroot -pdevpass stn_atacs

# 3) ผู้ใช้ตัวอย่างสำหรับเครื่องพัฒนา (รหัสผ่านอยู่ในคอมเมนต์ของไฟล์ที่สร้าง)
node scripts/generate-seed-users.mjs > database/seed_users.sql
docker exec -i atacs-db mysql -uroot -pdevpass stn_atacs < database/seed_users.sql

node scripts/check-database.mjs  # ตรวจว่าโครงสร้างครบ (อ่านอย่างเดียว)
```

ไฟล์ `database/seed_*.sql` และ dump ข้อมูลจริงถูก `.gitignore` ไว้ ห้าม commit
ถ้าต้องใช้ข้อมูลจริง ให้ขอ dump จาก backup บน server และใช้ `THAID_CID_*` ชุดเดียวกับ production

## 4. รัน ทดสอบ build

```bash
npm run dev                          # http://localhost:3000/stns-atacs
npm test                             # node --test tests/*.test.mjs (ไม่ต้องใช้ฐานข้อมูล)
npx tsc --noEmit -p tsconfig.json
npm run lint

# build และรันแบบ production (base path ต้องตั้งทั้งตอน build และ start)
NEXT_PUBLIC_BASE_PATH=/stns-atacs TELEGRAM_BOT_TOKEN= TELEGRAM_CHAT_ID= npm run build
NEXT_PUBLIC_BASE_PATH=/stns-atacs npm run start -- --hostname 127.0.0.1 --port 3100
```

## 5. ข้อตกลงในการพัฒนา

- อ่าน `AGENTS.md` ก่อน: เป็น Next.js 16 ที่ API ต่างจากรุ่นเก่า ถ้าไม่แน่ใจให้ดู `node_modules/next/dist/docs/`
- ทำแบบ TDD: เขียนเทสต์ใน `tests/*.test.mjs` ให้ล้มก่อน แล้วค่อยเขียนโค้ด ไฟล์ `.ts` ใน `lib/` โหลดในเทสต์ด้วย `tests/helpers/load-ts.mjs`
- ระหว่างพัฒนาให้ปิด Telegram (`TELEGRAM_BOT_TOKEN=` และ `TELEGRAM_CHAT_ID=` ว่าง) ข้อมูลและ session ที่ใช้ทดสอบต้องลบทิ้งหลังใช้
- UI และข้อความเป็นภาษาไทย ค่าในฐานข้อมูลเป็นรหัสภาษาอังกฤษ (เช่น `Office`, `Active`, `Interface`)
- การคำนวณค่าเสื่อมทั้งระบบใช้ `lib/asset-valuation.ts` ตัวเดียว: เส้นตรง ตามอัตราในตาราง คิดรายวัน ราคาซาก 1 บาท ห้ามแยกสูตรไปคำนวณที่อื่น

### เปลี่ยนโครงสร้างฐานข้อมูล

1. เพิ่มไฟล์ `database/add_<ชื่อ>.sql` ที่รันซ้ำได้ (ตรวจด้วย `information_schema` ก่อน ALTER)
2. อัปเดต `database/schema-requirements.json` (ใช้โดย `scripts/check-database.mjs` และ health check)
3. สร้าง `database/schema.sql` ใหม่จากฐานข้อมูลบนเครื่องที่รัน migration แล้ว:
   `mysqldump --default-character-set=utf8mb4 --no-data --skip-comments --skip-add-drop-table stn_atacs | sed -E 's/ AUTO_INCREMENT=[0-9]+//' > /tmp/schema.sql`
   ตรวจว่ามี `CREATE TABLE` ครบและคอมเมนต์ภาษาไทยไม่เพี้ยน (`grep -c 'à¸'` ต้องได้ 0) ก่อนนำไปแทน `database/schema.sql` และรัน migration ด้วย `mysql --default-character-set=utf8mb4` เสมอ
4. ตอน deploy ให้ backup ฐานข้อมูลก่อน แล้วรัน migration ก่อน build

## 6. Deploy (ภาพรวม)

production รันเป็น container `stn-atacs-app` ใน compose project `stn-eoc` บน server ของ สสจ.สตูล
**ที่อยู่ server, SSH key และไฟล์ `.env` ไม่อยู่ใน repo** ต้องขอสิทธิ์เข้าถึงก่อน แล้วเพิ่ม SSH key ของเครื่องใหม่ให้ server

ลำดับขั้นตอน:

1. ทดสอบให้ผ่าน: `npm test`, `tsc`, `lint` และ `build`
2. commit และ push ไป `origin/main`
3. บน server: ตรวจว่า `git status` สะอาด แล้ว backup ฐานข้อมูลถ้ามี migration
4. `git pull --ff-only` แล้ว tag image เดิมไว้ rollback (`stn-eoc-stn-atacs-app:pre-<commit>-<เวลา>`)
5. ในโฟลเดอร์ `stn-eoc`: `docker compose build stn-atacs-app` แล้ว `docker compose up -d --no-deps --no-build stn-atacs-app`
6. ตรวจ `/stns-atacs/api/health/` ให้ได้ `{"status":"ok","db":"ok"}` ถ้าไม่ผ่านให้ใช้ image ที่ tag ไว้ rollback

## 7. งานค้าง ณ ธ.ค. 2569

- Provider ID: deploy แล้ว รอผู้ดูแลใส่ `PROVIDER_ID_BINDING_KEY` บน server และลงทะเบียน callback กับ Health ID
- ThaiD: callback URL ไม่ตรง ต้องแก้ใน DOPA RP Management
- ครุภัณฑ์เดิมทั้งหมดยังไม่ได้ระบุ "ประเภทการนำเข้าข้อมูลเงิน" (Interface / Non-Interface) ตอนแก้ไขรายการเดิม ระบบจะบังคับให้เลือกก่อนบันทึก
- ยังไม่ได้รัน `database/reclassify_unknown_agent_events.sql` บน production
- Provider ID มีสวิตช์เปิด/ปิดที่ ตั้งค่าระบบ → การเข้าสู่ระบบ และหน้า ความปลอดภัยระบบ มีรายการตรวจการตั้งค่าเซิร์ฟเวอร์
- การ์ดย่อยจาก code review รอบก่อน (N1/N2/N5/N7–N10, MAN5, M3–M6) ยังไม่ได้ทำ

## 8. แผนที่โค้ดส่วนสำคัญ

| เรื่อง | ไฟล์ |
|---|---|
| ทะเบียนครุภัณฑ์ / ฟอร์ม | `lib/assets.ts`, `lib/asset-input.ts`, `app/(main)/assets/` |
| นำเข้า CSV/Excel (หัวคอลัมน์ไทย ตรวจซ้ำ ตรวจข้อมูลจำเป็น) | `lib/asset-import-columns.ts`, `lib/asset-import-check.ts`, `app/api/import/assets/route.ts` |
| ค่าเสื่อม / มูลค่าคงเหลือ | `lib/asset-valuation.ts`, `lib/asset-depreciation.ts` |
| รายงานประจำเดือน (Excel + PDF) | `lib/monthly-asset-report*.ts`, `app/api/export/monthly-asset-report/`, `app/print/assets/monthly/` |
| สิทธิ์และขอบเขตหน่วยงาน | `lib/role-permissions.ts`, `lib/facility-scope.ts` |
| เข้าสู่ระบบ (รหัสผ่าน / ThaiD / Google / Provider ID) | `lib/auth.ts`, `lib/provider-id.ts`, `app/api/auth/` |
| คู่มือ / ทัวร์แนะนำ | `lib/user-manual.ts`, `lib/help/` |
| Agent เก็บข้อมูลเครื่องคอมพิวเตอร์ | `lib/agent.ts`, `public/agent/` |
