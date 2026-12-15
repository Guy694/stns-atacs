import { ACQUISITION_METHODS, MONEY_INTERFACE_TYPE_TITLE, MONEY_INTERFACE_TYPES, FUNDING_SOURCES } from "@/lib/acquisition-options";
import { ASSET_CREATE_CLASS_OPTIONS } from "@/lib/asset-classes";
import { ASSET_DETAIL_FIELDS, DETAIL_COLUMNS } from "@/lib/asset-details";

/**
 * คำอธิบายคอลัมน์ของไฟล์นำเข้าทรัพย์สิน (CSV / Excel)
 *
 * ไฟล์นี้เป็นแหล่งข้อมูลเดียว (single source of truth) ใช้ทั้ง
 *   - หัวคอลัมน์และแถวตัวอย่างของไฟล์ต้นแบบ
 *   - ชีต "คำอธิบายคอลัมน์" ในไฟล์ Excel ต้นแบบ
 *   - ตารางอธิบายในหน้าจอนำเข้าข้อมูล
 * เพื่อไม่ให้เอกสารกับระบบไม่ตรงกัน
 */
export type ImportColumnRequirement = "required" | "conditional" | "optional" | "key";

export type ImportColumn = {
  column: string;
  /** หัวคอลัมน์ภาษาไทยในไฟล์ต้นแบบ/ไฟล์ส่งออก (ช่องจำเป็นลงท้ายด้วย *) — ตอนนำเข้ารับทั้งหัวไทยและรหัส column */
  header: string;
  label: string;
  requirement: ImportColumnRequirement;
  /** รูปแบบค่าที่รับ เช่น ข้อความ, ตัวเลข, YYYY-MM-DD */
  format: string;
  /** ค่าที่อนุญาต (ถ้ามีชุดค่าตายตัว) */
  allowed?: string;
  example: string;
  note?: string;
};

type ColumnInfo = Omit<ImportColumn, "header">;

export const REQUIREMENT_LABELS: Record<ImportColumnRequirement, string> = {
  key: "กุญแจอ้างอิง",
  required: "จำเป็น",
  conditional: "จำเป็นบางกรณี",
  optional: "ไม่บังคับ",
};

const classList = ASSET_CREATE_CLASS_OPTIONS.map((option) => option.value).join(", ");
const fundingList = FUNDING_SOURCES.map((item) => `${item.value} (${item.label})`).join(", ");
const methodList = ACQUISITION_METHODS.map((item) => `${item.value} (${item.label})`).join(", ");

const CORE_COLUMNS: ColumnInfo[] = [
  {
    column: "id",
    label: "รหัสอ้างอิงในระบบ",
    requirement: "key",
    format: "ตัวเลข",
    example: "",
    note: "เว้นว่าง = เพิ่มรายการใหม่ · ใส่เลข id = แก้ไขรายการเดิม (ต้องอยู่ในหน่วยงานที่เลือก) วิธีที่ปลอดภัยที่สุดคือส่งออกข้อมูลเดิมมาแก้แล้วนำเข้ากลับ",
  },
  {
    column: "work_group_id",
    label: "รหัสกลุ่มงาน",
    requirement: "conditional",
    format: "ตัวเลข",
    example: "3",
    note: "หน่วยงานที่มีกลุ่มงาน (รพ./สสจ./สสอ.) ต้องระบุ · ดูรหัสได้จากหน้าจอนำเข้าข้อมูล หรือกรอกคอลัมน์ ชื่อกลุ่มงาน แทนได้",
  },
  {
    column: "work_group_name",
    label: "ชื่อกลุ่มงาน",
    requirement: "optional",
    format: "ข้อความ",
    example: "งานธุรการ",
    note: "ใช้แทนรหัสกลุ่มงานได้ ต้องตรงกับชื่อกลุ่มงานที่เปิดใช้งานอยู่ในหน่วยงานนั้น (ถ้ากรอกทั้งสองช่อง ระบบใช้รหัสกลุ่มงาน)",
  },
  {
    column: "asset_registration_no",
    label: "เลขทะเบียนครุภัณฑ์",
    requirement: "optional",
    format: "ข้อความ",
    example: "7440-001-0006/186/69",
    note: "ห้ามซ้ำกับรายการอื่นในระบบ · เว้นว่างได้ถ้ายังไม่ได้กำหนดเลข",
  },
  { column: "asset_name", label: "ชื่อครุภัณฑ์", requirement: "required", format: "ข้อความ", example: "เครื่องคอมพิวเตอร์แบบที่ 1", note: "จำเป็นทุกแถว ถ้าเว้นว่างระบบแจ้งและข้ามแถวนั้น" },
  {
    column: "asset_class",
    label: "ประเภทครุภัณฑ์ (20 ประเภท)",
    requirement: "conditional",
    format: "รหัสภาษาอังกฤษ",
    allowed: classList,
    example: "IT",
    note: "เว้นว่าง = IT (ครุภัณฑ์คอมพิวเตอร์) · ประเภทนี้เป็นตัวกำหนดอายุการใช้งานและอัตราค่าเสื่อมราคา",
  },
  { column: "asset_category", label: "หมวด (เฉพาะครุภัณฑ์คอมพิวเตอร์)", requirement: "conditional", format: "รหัส", allowed: "Hardware, Software", example: "Hardware", note: "ใช้เฉพาะเมื่อ ประเภทครุภัณฑ์ = IT" },
  { column: "asset_group", label: "กลุ่มย่อยเดิม", requirement: "optional", format: "ข้อความ", example: "Computer", note: "ข้อมูลเดิมของระบบ ไม่จำเป็นสำหรับข้อมูลใหม่" },
  { column: "device_type", label: "ประเภทอุปกรณ์", requirement: "optional", format: "ข้อความ", example: "Desktop", note: "ควรใช้ชื่อที่มีอยู่แล้วในระบบ (ตั้งค่า > ประเภทอุปกรณ์)" },
  { column: "subtype_id", label: "รหัสประเภทย่อย", requirement: "optional", format: "ตัวเลข", example: "", note: "ใช้กับครุภัณฑ์ที่ไม่ใช่คอมพิวเตอร์ · ใส่ __CLEAR__ เพื่อล้างค่าเดิมตอนแก้ไข" },
  { column: "manufacturer_brand", label: "ยี่ห้อ", requirement: "optional", format: "ข้อความ", example: "ASUS" },
  { column: "manufacturer_model", label: "รุ่น / แบบ", requirement: "optional", format: "ข้อความ", example: "ExpertCenter D500" },
  { column: "manufacturer_specification", label: "คุณลักษณะ", requirement: "optional", format: "ข้อความ", example: "CPU i5 / RAM 16 GB / SSD 512 GB" },
  { column: "serial_number", label: "Serial Number", requirement: "optional", format: "ข้อความ", example: "SN-0001", note: "ห้ามซ้ำภายในหน่วยงานเดียวกัน (ยกเว้นค่าอย่าง -, N/A, ไม่มี)" },
  { column: "operating_system", label: "ระบบปฏิบัติการ", requirement: "optional", format: "ข้อความ", example: "Windows", note: "ใช้เฉพาะครุภัณฑ์คอมพิวเตอร์" },
  { column: "operating_system_version", label: "รุ่นระบบปฏิบัติการ", requirement: "optional", format: "ข้อความ", example: "11 Pro" },
  { column: "windows_license_status", label: "สถานะลิขสิทธิ์ Windows", requirement: "conditional", format: "รหัส", allowed: "Genuine (Windows แท้), Pirated (Windows เถื่อน)", example: "Genuine", note: "จำเป็นเมื่อเป็นเครื่องคอมพิวเตอร์ (ประเภทครุภัณฑ์ = IT, หมวด Hardware, ประเภทอุปกรณ์เป็น Desktop/Notebook/คอมพิวเตอร์)" },
  { column: "private_ip", label: "IP ภายใน", requirement: "optional", format: "IPv4 หรือ IPv4/prefix", example: "192.168.1.10" },
  { column: "public_ip", label: "IP สาธารณะ", requirement: "optional", format: "IPv4", example: "" },
  { column: "owner_name", label: "ผู้รับผิดชอบ / ผู้ครอบครอง", requirement: "optional", format: "ข้อความ", example: "นางสาวสมหญิง ใจดี" },
  { column: "location_detail", label: "ที่ตั้ง", requirement: "optional", format: "ข้อความ", example: "ห้องธุรการ ชั้น 1", note: "พิมพ์ได้อิสระ ค่าใหม่จะกลายเป็นตัวเลือกในแบบฟอร์มให้ครั้งถัดไป" },
  { column: "current_status", label: "สถานะ", requirement: "optional", format: "รหัส", allowed: "Active (พร้อมใช้งาน), Broken (ชำรุด), Inactive (ไม่ใช้งาน)", example: "Active", note: "เว้นว่าง = Active · จำหน่ายแล้ว/สูญหาย บันทึกผ่านคำขอจำหน่ายที่อนุมัติแล้วเท่านั้น นำเข้าไม่ได้" },
  { column: "purchase_price", label: "ราคาที่ได้มา (บาท)", requirement: "optional", format: "ตัวเลข ไม่ใส่คอมมา", example: "24000", note: "จำเป็นถ้าต้องการให้ระบบคิดค่าเสื่อมราคาและออกทะเบียนคุมทรัพย์สิน" },
  { column: "purchase_date", label: "วันที่ได้มา", requirement: "optional", format: "YYYY-MM-DD (ค.ศ.)", example: "2026-06-16", note: "ใช้เป็นวันเริ่มคิดค่าเสื่อมราคา · ต้องเป็น ค.ศ. เช่น พ.ศ. 2569 = 2026" },
  { column: "purchase_order_no", label: "เลขที่ใบสั่งซื้อ / สัญญา", requirement: "optional", format: "ข้อความ", example: "PO-2569-001" },
  { column: "maintenance_start_date", label: "วันเริ่ม MA", requirement: "optional", format: "YYYY-MM-DD", example: "2026-06-16" },
  { column: "maintenance_end_date", label: "วันสิ้นสุด MA", requirement: "optional", format: "YYYY-MM-DD", example: "2029-06-15", note: "ใช้เตือนสัญญาใกล้หมดอายุ" },
  { column: "installed_at", label: "วันที่ติดตั้ง / เริ่มใช้งาน", requirement: "optional", format: "YYYY-MM-DD", example: "2026-06-20", note: "ใช้แทนวันที่ได้มาในการคิดค่าเสื่อม เมื่อไม่มีวันที่ได้มา" },
  { column: "usage_description", label: "ลักษณะการใช้งาน", requirement: "optional", format: "ข้อความ", example: "ใช้งานธุรการ" },
  { column: "useful_life_years", label: "อายุการใช้งาน (ปี)", requirement: "optional", format: "ตัวเลข", example: "", note: "เว้นว่างให้ระบบใช้ค่าตามตารางอายุการใช้งานของกระทรวง · ใส่ __CLEAR__ เพื่อกลับไปใช้ค่าตามตาราง" },
  { column: "asset_code_prefix", label: "คำนำหน้าเลขครุภัณฑ์", requirement: "optional", format: "ข้อความ", example: "สสจ.สต.", note: "เว้นว่างให้ใช้ค่าประจำหน่วยงาน" },
  { column: "asset_accounting_code", label: "รหัสสินทรัพย์ (บัญชี)", requirement: "optional", format: "ข้อความ", example: "110000708882", note: "เลขสินทรัพย์จากระบบบัญชี ใช้ในใบตรวจสอบพัสดุประจำปี" },
  { column: "funding_source", label: "ประเภทเงินที่ใช้ซื้อ", requirement: "optional", format: "รหัส หรือชื่อภาษาไทย", allowed: fundingList, example: "Budget", note: "ใช้ในทะเบียนคุมทรัพย์สิน (ช่องประเภทเงิน)" },
  { column: "acquisition_method", label: "วิธีการได้มา", requirement: "optional", format: "รหัส หรือชื่อภาษาไทย", allowed: methodList, example: "Specific", note: "ใช้ในทะเบียนคุมทรัพย์สิน (ช่องวิธีการได้มา)" },
  { column: "vendor_name", label: "ผู้ขาย / ผู้รับจ้าง / ผู้บริจาค", requirement: "optional", format: "ข้อความ ไม่เกิน 255 ตัวอักษร", example: "บริษัท ตัวอย่าง จำกัด" },
  { column: "warranty_end_date", label: "วันสิ้นสุดการรับประกัน", requirement: "optional", format: "YYYY-MM-DD", example: "2029-06-15" },
  {
    column: "money_interface_type",
    label: MONEY_INTERFACE_TYPE_TITLE,
    requirement: "required",
    format: "รหัส",
    allowed: MONEY_INTERFACE_TYPES.map((item) => item.value === item.label ? item.value : `${item.value} (${item.label})`).join(", "),
    example: "Interface",
    note: "จำเป็นทุกแถว แยกจากคอลัมน์ แหล่งเงิน · แก้ไขรายการเดิมที่เคยระบุแล้วเว้นว่างได้ ระบบคงค่าเดิม",
  },
  { column: "unit_name", label: "หน่วยนับ", requirement: "optional", format: "ข้อความ ไม่เกิน 30 ตัวอักษร", example: "เครื่อง", note: "เช่น เครื่อง ชุด ตัว คัน" },
];

/** คอลัมน์รายละเอียดเฉพาะกลุ่ม (ใช้เฉพาะครุภัณฑ์บางประเภท) */
const DETAIL_COLUMN_INFO = new Map<string, { label: string; classes: string[]; type?: string }>();
for (const [assetClass, fields] of Object.entries(ASSET_DETAIL_FIELDS)) {
  for (const field of fields) {
    const entry = DETAIL_COLUMN_INFO.get(field.key) ?? { label: field.label, classes: [], type: field.type };
    if (!entry.classes.includes(assetClass)) entry.classes.push(assetClass);
    DETAIL_COLUMN_INFO.set(field.key, entry);
  }
}

const DETAIL_IMPORT_COLUMNS: ColumnInfo[] = DETAIL_COLUMNS.map((column) => {
  const info = DETAIL_COLUMN_INFO.get(column);
  const format = info?.type === "date" ? "YYYY-MM-DD" : info?.type === "number" ? "ตัวเลข" : "ข้อความ";
  return {
    column,
    label: info?.label ?? column,
    requirement: "optional" as const,
    format,
    example: "",
    note: `รายละเอียดเฉพาะกลุ่ม ${(info?.classes ?? []).slice(0, 4).join(", ")}${(info?.classes?.length ?? 0) > 4 ? " และกลุ่มอื่น" : ""} · ใส่ __CLEAR__ เพื่อล้างค่าเดิม`,
  };
});

/**
 * ลำดับคอลัมน์ในไฟล์ต้นแบบ — ต้องตรงกับลำดับที่ /api/export/assets เขียนข้อมูลออกมา
 * คอลัมน์ที่เพิ่มภายหลังต่อท้ายเสมอ เพื่อให้ไฟล์เก่าที่ผู้ใช้เก็บไว้ยังใช้ได้
 * (การนำเข้าอ่านจากชื่อหัวคอลัมน์ ไม่ใช่ตำแหน่ง ลำดับจึงมีผลกับไฟล์ที่ระบบสร้างเท่านั้น)
 */
const COLUMN_ORDER = [
  "id", "work_group_id", "asset_registration_no", "asset_name", "asset_class", "asset_category", "asset_group",
  "device_type", "manufacturer_brand", "manufacturer_model", "manufacturer_specification", "serial_number",
  "operating_system", "operating_system_version", "windows_license_status", "private_ip", "public_ip",
  "owner_name", "location_detail", "current_status", "purchase_price", "purchase_date", "purchase_order_no",
  "maintenance_start_date", "maintenance_end_date", "installed_at", "usage_description", "subtype_id",
  ...DETAIL_COLUMNS,
  "useful_life_years", "asset_code_prefix", "asset_accounting_code", "funding_source", "acquisition_method",
  "vendor_name", "warranty_end_date", "unit_name",
  // เพิ่มใหม่ (ก.ย. 2569): กรอกชื่อกลุ่มงานแทนรหัสได้
  "work_group_name",
  // เพิ่มใหม่ (พ.ย. 2569): ประเภทการนำเข้าข้อมูลเงิน เฉพาะเงินงบประมาณ
  "money_interface_type",
];

const ALL_COLUMNS = [...CORE_COLUMNS, ...DETAIL_IMPORT_COLUMNS];

/** หัวคอลัมน์ภาษาไทย (คอลัมน์ข้อมูลเฉพาะใช้ชื่อช่องในแบบฟอร์ม) */
const THAI_HEADERS: Record<string, string> = {
  id: "รหัสอ้างอิงในระบบ",
  work_group_id: "รหัสกลุ่มงาน",
  work_group_name: "ชื่อกลุ่มงาน",
  asset_registration_no: "เลขครุภัณฑ์",
  asset_name: "ชื่อครุภัณฑ์",
  asset_class: "ประเภทครุภัณฑ์",
  asset_category: "หมวดคอมพิวเตอร์",
  asset_group: "กลุ่มย่อยเดิม",
  device_type: "ประเภทอุปกรณ์",
  subtype_id: "รหัสประเภทย่อย",
  manufacturer_brand: "ยี่ห้อ",
  manufacturer_model: "รุ่น",
  manufacturer_specification: "คุณลักษณะ",
  serial_number: "หมายเลขเครื่อง",
  operating_system: "ระบบปฏิบัติการ",
  operating_system_version: "รุ่นระบบปฏิบัติการ",
  windows_license_status: "สถานะลิขสิทธิ์ Windows",
  private_ip: "IP ภายใน",
  public_ip: "IP สาธารณะ",
  owner_name: "ผู้รับผิดชอบ",
  location_detail: "ที่ตั้ง",
  current_status: "สถานะ",
  purchase_price: "ราคาที่ได้มา (บาท)",
  purchase_date: "วันที่ได้มา",
  purchase_order_no: "เลขที่สัญญา/ใบสั่งซื้อ",
  maintenance_start_date: "วันเริ่ม MA",
  maintenance_end_date: "วันสิ้นสุด MA",
  installed_at: "วันที่ติดตั้ง/เริ่มใช้งาน",
  usage_description: "ลักษณะการใช้งาน",
  useful_life_years: "อายุการใช้งาน (ปี)",
  asset_code_prefix: "รหัสหน่วยงาน (นำหน้าเลขครุภัณฑ์)",
  asset_accounting_code: "รหัสสินทรัพย์",
  funding_source: "แหล่งเงิน",
  acquisition_method: "วิธีการได้มา",
  vendor_name: "ผู้ขาย/ผู้รับจ้าง/ผู้บริจาค",
  warranty_end_date: "วันสิ้นสุดการรับประกัน",
  unit_name: "หน่วยนับ",
  money_interface_type: MONEY_INTERFACE_TYPE_TITLE,
  utility_system: "ระบบสาธารณูปโภค / ชนิดอุปกรณ์ไฟฟ้า",
};

export const IMPORT_COLUMNS: ImportColumn[] = COLUMN_ORDER.map((column) => {
  const found = ALL_COLUMNS.find((item) => item.column === column);
  if (!found) throw new Error(`ไม่มีคำอธิบายของคอลัมน์ ${column} ใน lib/asset-import-columns.ts`);
  const thai = THAI_HEADERS[column] ?? found.label;
  return { ...found, header: found.requirement === "required" ? `${thai} *` : thai };
});

export const IMPORT_HEADERS = IMPORT_COLUMNS.map((item) => item.column);
export const IMPORT_THAI_HEADERS = IMPORT_COLUMNS.map((item) => item.header);

const headerKey = (value: string) => value.replace(/\*/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const HEADER_LOOKUP = new Map<string, string>(
  IMPORT_COLUMNS.flatMap((item) => [[headerKey(item.header), item.column], [headerKey(item.column), item.column]])
);

/** หัวคอลัมน์ในไฟล์ (ไทยหรือรหัส ไม่สน * ช่องว่าง และตัวพิมพ์) → รหัสคอลัมน์ หรือ null ถ้าไม่รู้จัก */
export function resolveImportHeader(raw: string) {
  return HEADER_LOOKUP.get(headerKey(raw)) ?? null;
}

/** หัวคอลัมน์ภาษาไทยของรหัส (ใช้แสดงในคู่มือ) */
export function importHeaderOf(column: string) {
  return IMPORT_COLUMNS.find((item) => item.column === column)?.header ?? column;
}

/** ชื่อไทยแบบไม่มี * สำหรับข้อความแจ้งเตือน */
export function importLabelOf(column: string) {
  return importHeaderOf(column).replace(/\s*\*$/, "");
}

/** แปลงทุกแถวให้ใช้รหัสคอลัมน์ และคืนรายชื่อคอลัมน์ที่ไม่รู้จัก */
export function normalizeImportRows(rows: ReadonlyArray<Record<string, unknown>>) {
  const headers = rows.length ? Object.keys(rows[0]) : [];
  const mapping = headers.map((header) => [header, resolveImportHeader(header)] as const);
  const unknownColumns = mapping.filter(([header, column]) => header.trim() && !column).map(([header]) => header);
  const normalized = rows.map((row) => {
    const out: Record<string, string> = {};
    for (const [header, column] of mapping) {
      if (!column) continue;
      const value = row[header];
      const text = value === undefined || value === null ? "" : String(value);
      // ถ้ามีทั้งหัวไทยและรหัสของคอลัมน์เดียวกัน ใช้ช่องที่มีค่า
      if (!(column in out) || (!out[column].trim() && text.trim())) out[column] = text;
    }
    return out;
  });
  return { rows: normalized, unknownColumns };
}

export function importSampleRow(values: Record<string, string>) {
  return IMPORT_HEADERS.map((header) => values[header] ?? "");
}

/** แถวตัวอย่างในไฟล์ต้นแบบ (Excel/CSV และ docs/atacs-assets-import-example.csv) — ใช้ค่า example ของทุกคอลัมน์ */
export function importTemplateSampleRow() {
  return importSampleRow({
    ...Object.fromEntries(IMPORT_COLUMNS.map((column) => [column.column, column.example])),
    // รหัสกลุ่มงานต่างกันในแต่ละหน่วยงาน จึงเว้นว่างในแถวตัวอย่าง (ดูรหัสจริงได้ที่หน้าจอนำเข้าข้อมูล)
    work_group_id: "",
    work_group_name: "",
  });
}

/**
 * สรุปข้อมูลที่ต้องกรอกในไฟล์นำเข้า — แสดงในหน้าต่างนำเข้า คู่มือ และชีตคำอธิบายของไฟล์ Excel
 * ทุกคอลัมน์ที่ "จำเป็นบางกรณี" ต้องมีเงื่อนไขอยู่ในรายการนี้ (ตรวจในเทสต์)
 */
export const IMPORT_REQUIRED_RULES: ReadonlyArray<{ when: string; columns: readonly string[]; detail: string }> = [
  { when: "ทุกแถว", columns: ["asset_name"], detail: "ชื่อครุภัณฑ์ ถ้าว่างระบบข้ามแถวนั้น" },
  { when: "ทุกแถว (แยกจากแหล่งเงิน)", columns: ["money_interface_type"], detail: `${MONEY_INTERFACE_TYPE_TITLE}: Interface หรือ NonInterface (แก้ไขรายการที่เคยระบุแล้ว เว้นว่างได้)` },
  { when: "หน่วยบริการที่มีกลุ่มงาน", columns: ["work_group_id", "work_group_name"], detail: "กรอกอย่างใดอย่างหนึ่ง ดูรหัสได้ในหน้าต่างนำเข้าเมื่อเลือกหน่วยบริการ" },
  { when: "ไม่ใช่ครุภัณฑ์คอมพิวเตอร์", columns: ["asset_class"], detail: "รหัสประเภทภาษาอังกฤษ เช่น Office Vehicle Medical ถ้าเว้นว่าง ระบบถือเป็น IT" },
  { when: "ครุภัณฑ์คอมพิวเตอร์ (ประเภทครุภัณฑ์ = IT)", columns: ["asset_category"], detail: "Hardware หรือ Software ถ้าเว้นว่าง ระบบถือเป็น Hardware" },
  { when: "คอมพิวเตอร์ Desktop / Notebook", columns: ["windows_license_status"], detail: "Genuine (Windows แท้) หรือ Pirated (Windows เถื่อน)" },

  { when: "แก้ไขรายการเดิม", columns: ["id"], detail: "ใช้ id จากไฟล์ส่งออกล่าสุดของหน่วยบริการเดียวกัน เพิ่มรายการใหม่ให้เว้นว่าง" },
];
