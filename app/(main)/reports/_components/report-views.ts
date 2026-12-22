/**
 * รายการรายงานทั้งหมด: ชื่อเต็มของรายงาน คำอธิบายว่าใช้ทำอะไร ช่วงข้อมูล และไฟล์ที่ดาวน์โหลดได้
 * ใช้ทั้งเมนูเลือกรายงาน (การ์ด) และหัวรายงานที่กำลังดู เพื่อให้ชื่อตรงกันทุกที่
 */
export const REPORT_OUTPUT_LABELS = { xlsx: "Excel", pdf: "PDF", csv: "CSV" } as const;
export type ReportOutput = keyof typeof REPORT_OUTPUT_LABELS;

export type ReportViewInfo = {
  key: string;
  /** ชื่อสั้นในเมนูมือถือ */
  label: string;
  /** ชื่อเต็มของรายงาน */
  title: string;
  description: string;
  period: string;
  outputs: readonly ReportOutput[];
};

export const REPORT_VIEW_GROUPS = [
  {
    label: "รายงานการเงิน / ส่งงานบัญชี",
    hint: "ไฟล์สำหรับส่งงานการเงินและบัญชี",
    views: [
      {
        key: "monthly",
        label: "รายงานประจำเดือน",
        title: "รายงานประจำเดือนของครุภัณฑ์",
        description: "ทะเบียนทรัพย์สินสรุปรวมและรายชิ้น ค่าเสื่อมยกมา ประจำเดือน ยกไป เลือก Interface / Non-Interface ได้ มีช่องลงชื่อผู้จัดทำ",
        period: "รายเดือน",
        outputs: ["xlsx", "pdf"],
      },
      {
        key: "valuation",
        label: "มูลค่าคงเหลือและค่าเสื่อม",
        title: "รายงานมูลค่าคงเหลือและค่าเสื่อมราคา",
        description: "ราคาทุน ค่าเสื่อมปีงบ ค่าเสื่อมสะสม และมูลค่าสุทธิ แยกตามประเภทและหน่วยงาน พร้อมทะเบียนค่าเสื่อมรายชิ้น",
        period: "ปีงบประมาณ",
        outputs: ["pdf", "csv"],
      },
      {
        key: "depreciation",
        label: "งบค่าเสื่อมราคาประจำปี",
        title: "งบแสดงการเปลี่ยนแปลงค่าเสื่อมราคา",
        description: "ค่าเสื่อมสะสมยกมา ค่าเสื่อมปีนี้ และยอดยกไป ของแต่ละหน่วยงาน ปิดยอดทุก 30 กันยายน",
        period: "ปีงบประมาณ",
        outputs: ["csv"],
      },
    ],
  },
  {
    label: "รายงานบริหารครุภัณฑ์",
    hint: "ใช้วางแผนจัดหา ซ่อม และติดตามสัญญา",
    views: [
      {
        key: "replacement",
        label: "แผนจัดหาทดแทน",
        title: "แผนการจัดหาครุภัณฑ์ทดแทน",
        description: "รายการที่ควรจัดหาทดแทนในปีงบถัดไป จากสภาพชำรุด ครบอายุการใช้งาน หรือซ่อมบ่อย มีช่องลงชื่อ",
        period: "ปีงบถัดไป",
        outputs: ["xlsx"],
      },
      {
        key: "broken",
        label: "ชำรุด / ไม่ใช้งาน",
        title: "รายงานครุภัณฑ์ชำรุดและไม่ใช้งาน",
        description: "รายการที่สถานะชำรุดหรือไม่ใช้งาน เพื่อส่งซ่อมหรือพิจารณาจำหน่าย",
        period: "ณ วันนี้",
        outputs: [],
      },
      {
        key: "expiring",
        label: "สัญญา MA ใกล้หมด",
        title: "รายงานสัญญาบำรุงรักษา (MA) ใกล้หมดอายุ",
        description: "ครุภัณฑ์ที่สัญญาบำรุงรักษาจะหมดอายุภายใน 90 วัน เพื่อต่อสัญญาให้ทัน",
        period: "90 วันข้างหน้า",
        outputs: [],
      },
    ],
  },
  {
    label: "รายงานภาพรวม",
    hint: "ดูบนหน้าจอ ข้อมูลทั้งหมดส่งออกได้ด้วยปุ่ม ส่งออกทะเบียนทรัพย์สิน",
    views: [
      {
        key: "summary",
        label: "ภาพรวม",
        title: "รายงานสรุปภาพรวมทรัพย์สิน",
        description: "จำนวนครุภัณฑ์ทั้งหมดแยกตามสถานะ พร้อมใช้งาน ไม่ใช้งาน และชำรุด",
        period: "ณ วันนี้",
        outputs: [],
      },
      {
        key: "facility",
        label: "แยกตามหน่วยงาน",
        title: "รายงานครุภัณฑ์แยกตามหน่วยงาน",
        description: "จำนวนครุภัณฑ์และอัตราพร้อมใช้งานของแต่ละหน่วยบริการและอำเภอ",
        period: "ณ วันนี้",
        outputs: [],
      },
      {
        key: "type",
        label: "แยกตามประเภท",
        title: "รายงานครุภัณฑ์แยกตามประเภท",
        description: "จำนวนครุภัณฑ์ของแต่ละประเภท เช่น คอมพิวเตอร์ สำนักงาน การแพทย์ ยานพาหนะ",
        period: "ณ วันนี้",
        outputs: [],
      },
    ],
  },
  {
    label: "รายงานงานซ่อม โอนย้าย จำหน่าย",
    hint: "สรุปงานที่บันทึกในเมนูซ่อม โอนย้าย และจำหน่าย",
    views: [
      {
        key: "repairs",
        label: "งานซ่อม",
        title: "รายงานการซ่อมบำรุงครุภัณฑ์",
        description: "รายการแจ้งซ่อม สถานะ และค่าซ่อมรวมในปีงบ แยกตามหน่วยงาน",
        period: "ปีงบประมาณ",
        outputs: [],
      },
      {
        key: "transfers",
        label: "โอนย้าย",
        title: "รายงานการโอนย้ายครุภัณฑ์",
        description: "ครุภัณฑ์ที่โอนระหว่างหน่วยงานหรือกลุ่มงานในปีงบ พร้อมต้นทางและปลายทาง",
        period: "ปีงบประมาณ",
        outputs: [],
      },
      {
        key: "disposal",
        label: "จำหน่าย / สูญหาย",
        title: "รายงานการจำหน่ายและสูญหาย",
        description: "คำขอจำหน่ายและรายการสูญหายในปีงบ พร้อมผลการอนุมัติ ไฟล์ขออนุมัติจำหน่ายอยู่ที่เมนูจำหน่าย",
        period: "ปีงบประมาณ",
        outputs: [],
      },
    ],
  },
] as const satisfies ReadonlyArray<{ label: string; hint: string; views: readonly ReportViewInfo[] }>;

export type ReportView = (typeof REPORT_VIEW_GROUPS)[number]["views"][number]["key"];

export function reportInfo(key: string): ReportViewInfo | null {
  for (const group of REPORT_VIEW_GROUPS) {
    const found = (group.views as readonly ReportViewInfo[]).find((view) => view.key === key);
    if (found) return found;
  }
  return null;
}

export function reportViewHref(key: ReportView, fiscalYear: number, currentFiscalYear: number) {
  return `/reports?view=${key}${fiscalYear !== currentFiscalYear ? `&fy=${fiscalYear}` : ""}`;
}
