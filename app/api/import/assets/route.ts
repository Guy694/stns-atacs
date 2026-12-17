import { DETAIL_COLUMNS } from "@/lib/asset-details";
import { NextRequest, NextResponse } from "next/server";

import { isCrossSiteRequest } from "@/lib/request-guards";
import { revalidatePath } from "next/cache";
import type { RowDataPacket } from "mysql2/promise";

import { importLabelOf, normalizeImportRows } from "@/lib/asset-import-columns";
import { checkImportRows, describeImportIssue, type ExistingImportAsset, type ImportIssue } from "@/lib/asset-import-check";
import { isMissingSchemaError } from "@/lib/schema-errors";
import { parseAssetFields, type AssetFields, type ExistingAssetFields } from "@/lib/asset-input";
import { isItAsset, parseAssetClass } from "@/lib/asset-policy";
import { writeAuditLogSafe } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { createAsset, findOrCreateSurvey, updateAsset, type AssetInput } from "@/lib/assets";
import { assetNotDeletedSql, hasAssetSoftDelete } from "@/lib/asset-soft-delete";
import { selectRows } from "@/lib/mysql";
import { parseImportFile } from "@/lib/spreadsheet-parse";
import { canManageAssetRecord, canMutateAssets } from "@/lib/permissions";
import { hasPermission } from "@/lib/role-permissions";
import { readRequestIp, recordSecurityEvent } from "@/lib/security";
import { notifyTelegramSafe } from "@/lib/telegram";
import { dbDate, todayBangkok } from "@/lib/local-date";
import { userFacingError } from "@/lib/schema-errors";

type ImportRow = Record<string, unknown>;

/** SEC-11: เพดานของไฟล์นำเข้า (ปรับได้ด้วย env บนเซิร์ฟเวอร์ที่มีหน่วยความจำมากกว่า) */
function importLimit(name: "IMPORT_MAX_MB" | "IMPORT_MAX_ROWS", fallback: number) {
  const raw = typeof process === "undefined" ? undefined : process.env?.[name];
  const value = Number(raw);
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : fallback;
}
const MAX_IMPORT_BYTES = importLimit("IMPORT_MAX_MB", 5) * 1024 * 1024;
const MAX_IMPORT_ROWS = importLimit("IMPORT_MAX_ROWS", 5000);

type ExistingAssetRow = RowDataPacket & {
  id: number;
  facility_id: number;
  current_status: string | null;
  asset_class: string | null;
  work_group_id: number | null;
  survey_id: number;
};

type ImportError = {
  row: number;
  message: string;
};


function cell(row: ImportRow, key: string) {
  const value = row[key];
  return value === undefined || value === null ? "" : String(value).trim();
}

function optionalCell(row: ImportRow, key: string) {
  const value = cell(row, key);
  return value === "" ? undefined : value;
}

function normalizeWorkGroupName(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function parsePositiveId(value: string, fieldLabel: string) {
  if (!value) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldLabel} ต้องเป็นจำนวนเต็มบวก`);
  }
  return parsed;
}

function normalizeCategory(value: string | undefined, legacyGroup: string | undefined): "Hardware" | "Software" {
  const raw = (value || legacyGroup || "Hardware").trim().toLowerCase();
  if (["software", "system", "application", "app", "os"].includes(raw)) return "Software";
  if (["hardware", "network", "storage", "computer", "คอมพิวเตอร์"].includes(raw)) return "Hardware";
  throw new Error("หมวดคอมพิวเตอร์ต้องเป็น Hardware หรือ Software");
}

const COLUMN_FIELDS = {
  asset_name: "assetName", asset_registration_no: "assetRegistrationNo", asset_class: "assetClass",
  asset_category: "assetCategory", asset_group: "assetGroup", device_type: "deviceType",
  usage_description: "usageDescription", owner_name: "ownerName", operating_system: "operatingSystem",
  operating_system_version: "operatingSystemVersion", windows_license_status: "windowsLicenseStatus",
  private_ip: "privateIp", public_ip: "publicIp", location_detail: "locationDetail", current_status: "currentStatus",
  manufacturer_brand: "manufacturerBrand", manufacturer_model: "manufacturerModel",
  manufacturer_specification: "manufacturerSpecification", serial_number: "serialNumber",
  purchase_price: "purchasePrice", purchase_date: "purchaseDate", purchase_order_no: "purchaseOrderNo",
  maintenance_start_date: "maintenanceStartDate", maintenance_end_date: "maintenanceEndDate", installed_at: "installedAt",
  useful_life_years: "usefulLifeYears",
  asset_code_prefix: "assetCodePrefix", asset_accounting_code: "assetAccountingCode",
  funding_source: "fundingSource", money_interface_type: "moneyInterfaceType", acquisition_method: "acquisitionMethod", vendor_name: "vendorName",
  warranty_end_date: "warrantyEndDate", unit_name: "unitName",
} as const;

function buildInput(row: ImportRow, surveyId: number, workGroupId: number | undefined, updatedBy: string, existingRow?: ExistingAssetRow): AssetInput {
  if (!cell(row, "asset_name")) throw new Error("กรุณาระบุชื่อครุภัณฑ์");
  const fields: AssetFields = {};
  const existing: Record<string, unknown> = {};
  for (const [column, field] of Object.entries(COLUMN_FIELDS)) {
    fields[field] = optionalCell(row, column);
    if (existingRow) {
      const value = existingRow[column];
      existing[field] = value instanceof Date ? dbDate(value) : value;
    }
  }
  fields.subtypeId = optionalCell(row, "subtype_id");
  if (fields.subtypeId === "__CLEAR__") fields.subtypeId = "";
  for (const key of ["usefulLifeYears", "assetCodePrefix", "assetAccountingCode", "fundingSource", "moneyInterfaceType", "acquisitionMethod", "vendorName", "warrantyEndDate", "unitName"] as const) if (fields[key] === "__CLEAR__") fields[key] = "";
  for (const column of DETAIL_COLUMNS) {
    const value = optionalCell(row, column);
    fields[`detail_${column}`] = value === "__CLEAR__" ? "" : value;
  }
  const assetClass = parseAssetClass(fields.assetClass, existingRow?.asset_class);
  if (isItAsset({ assetClass }) && (fields.assetCategory || fields.assetGroup)) {
    fields.assetCategory = normalizeCategory(fields.assetCategory, fields.assetGroup);
  }
  const parsed = parseAssetFields(fields, existingRow ? existing as ExistingAssetFields : undefined);
  return {
    ...parsed, surveyId: existingRow?.survey_id ?? surveyId, workGroupId: workGroupId ?? existingRow?.work_group_id ?? null,
    lastUpdatedAt: todayBangkok(), updatedBy,
  };
}

/**
 * A soft-deleted asset keeps its registration number (UNIQUE survey_id + asset_registration_no still covers
 * the row and the trail must stay unambiguous), so re-importing that number is refused with a clear message.
 * Serial numbers of deleted assets no longer count as duplicates.
 */
async function validateUniqueValues(input: AssetInput, facilityId: number, assetId?: number) {
  if (input.assetRegistrationNo) {
    const duplicateRegistration = await selectRows<RowDataPacket & { id: number; deleted: number }>(
      `SELECT a.id, ${(await hasAssetSoftDelete()) ? "a.deleted_at IS NOT NULL" : "0"} AS deleted
       FROM information_assets a
       WHERE a.asset_registration_no = ?
         AND (? IS NULL OR a.id <> ?)
       LIMIT 1`,
      [input.assetRegistrationNo, assetId ?? null, assetId ?? null]
    );
    if (duplicateRegistration.length > 0) {
      throw new Error(Number(duplicateRegistration[0].deleted)
        ? "เลขทะเบียนทรัพย์สินนี้เคยใช้กับทรัพย์สินที่ถูกลบไปแล้ว จึงนำเข้าซ้ำไม่ได้ กรุณาใช้เลขทะเบียนอื่น หรือติดต่อผู้ดูแลระบบ"
        : "เลขทะเบียนทรัพย์สินนี้มีในระบบแล้ว");
    }
  }

  const serial = input.serialNumber?.trim();
  if (serial) {
    const duplicateSerial = await selectRows<RowDataPacket & { id: number }>(
      `SELECT a.id
       FROM information_assets a
       JOIN information_asset_surveys s ON s.id = a.survey_id
       WHERE s.facility_id = ?
         AND TRIM(a.serial_number) = ?
         AND (? IS NULL OR a.id <> ?)
         AND ${await assetNotDeletedSql("a")}
       LIMIT 1`,
      [facilityId, serial, assetId ?? null, assetId ?? null]
    );
    if (duplicateSerial.length > 0) throw new Error("Serial Number นี้มีอยู่แล้วในหน่วยบริการนี้");
  }
}

/** ค่าที่มีในระบบสำหรับตรวจซ้ำ — ค้นครั้งเดียวต่อไฟล์ เฉพาะรหัสที่อยู่ในไฟล์ */
async function loadImportLookups(rows: ReadonlyArray<Record<string, string>>, facilityId: number, notDeleted: string) {
  const distinct = (key: string) => [...new Set(rows.map((row) => (row[key] ?? "").trim()).filter(Boolean))];
  const placeholders = (values: unknown[]) => values.map(() => "?").join(",");
  const ids = distinct("id").filter((value) => /^\d+$/.test(value)).map(Number);
  const registrations = distinct("asset_registration_no");
  const accountingCodes = distinct("asset_accounting_code");
  const serials = distinct("serial_number");

  const existingById = new Map<number, ExistingImportAsset>();
  if (ids.length) {
    const found = await selectRows<RowDataPacket>(
      `SELECT a.* FROM information_assets a WHERE a.id IN (${placeholders(ids)}) AND ${notDeleted}`, ids
    );
    for (const row of found) existingById.set(Number(row.id), {
      id: Number(row.id), moneyInterfaceType: row.money_interface_type ?? null, workGroupId: row.work_group_id ?? null,
      assetClass: row.asset_class ?? null, assetCategory: row.asset_category ?? row.asset_group ?? null,
      deviceType: row.device_type ?? null, windowsLicenseStatus: row.windows_license_status ?? null,
    });
  }

  const dbRegistration = new Map<string, { id: number; deleted: boolean }>();
  if (registrations.length) {
    const deletedSql = (await hasAssetSoftDelete()) ? "a.deleted_at IS NOT NULL" : "0";
    const found = await selectRows<RowDataPacket>(
      `SELECT a.id, TRIM(a.asset_registration_no) AS code, ${deletedSql} AS deleted FROM information_assets a WHERE TRIM(a.asset_registration_no) IN (${placeholders(registrations)})`, registrations
    );
    for (const row of found) dbRegistration.set(String(row.code), { id: Number(row.id), deleted: Boolean(Number(row.deleted)) });
  }

  const dbAccounting = new Map<string, number[]>();
  if (accountingCodes.length) {
    try {
      const found = await selectRows<RowDataPacket>(
        `SELECT a.id, TRIM(a.asset_accounting_code) AS code FROM information_assets a WHERE TRIM(a.asset_accounting_code) IN (${placeholders(accountingCodes)}) AND ${notDeleted}`, accountingCodes
      );
      for (const row of found) dbAccounting.set(String(row.code), [...(dbAccounting.get(String(row.code)) ?? []), Number(row.id)]);
    } catch (error) {
      // ฐานข้อมูลที่ยังไม่มีคอลัมน์รหัสสินทรัพย์ ข้ามการตรวจนี้
      if (!isMissingSchemaError(error)) throw error;
    }
  }

  const dbSerial = new Map<string, number[]>();
  if (serials.length) {
    const found = await selectRows<RowDataPacket>(
      `SELECT a.id, TRIM(a.serial_number) AS code FROM information_assets a JOIN information_asset_surveys s ON s.id = a.survey_id
       WHERE s.facility_id = ? AND TRIM(a.serial_number) IN (${placeholders(serials)}) AND ${notDeleted}`, [facilityId, ...serials]
    );
    for (const row of found) dbSerial.set(String(row.code), [...(dbSerial.get(String(row.code)) ?? []), Number(row.id)]);
  }
  return { existingById, dbRegistration, dbAccounting, dbSerial };
}

export async function POST(req: NextRequest) {
  // คำขอนำเข้าต้องมาจากหน้าเว็บของระบบเอง (กัน CSRF จากแอปอื่นบนโดเมนเดียวกัน)
  if (isCrossSiteRequest(req.headers)) return NextResponse.json({ error: "คำขอไม่ได้มาจากหน้าเว็บของระบบ" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) {
    await recordSecurityEvent({
      eventType: "api_unauthorized",
      ipAddress: readRequestIp(req.headers),
      path: req.nextUrl.pathname,
      detail: "พยายาม import ครุภัณฑ์โดยไม่มี session",
    });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [canCreate, canUpdate] = await Promise.all([
    hasPermission(user.role, "assets.create"),
    hasPermission(user.role, "assets.update"),
  ]);
  if (!canMutateAssets(user) || (!canCreate && !canUpdate)) {
    await recordSecurityEvent({
      eventType: "api_forbidden",
      ipAddress: readRequestIp(req.headers),
      identity: user.fullName,
      path: req.nextUrl.pathname,
      detail: "พยายาม import ครุภัณฑ์โดยไม่มีสิทธิ์แก้ไข",
    });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "รูปแบบข้อมูลอัปโหลดไม่ถูกต้อง" }, { status: 400 });
  }
  const file = formData.get("file");
  // mode=check: ตรวจทั้งไฟล์ (ข้อมูลจำเป็น ข้อมูลซ้ำ รูปแบบค่า) โดยไม่บันทึกอะไร — หน้าต่างนำเข้าบังคับให้ตรวจก่อนทุกครั้ง
  const checkOnly = formData.get("mode") === "check";
  const facilityId = Number(formData.get("facilityId") ?? 0);
  if (!(file instanceof File) || !Number.isSafeInteger(facilityId) || facilityId <= 0) {
    return NextResponse.json({ error: "กรุณาเลือกไฟล์และหน่วยบริการ" }, { status: 400 });
  }
  if (!canManageAssetRecord(user, facilityId)) {
    return NextResponse.json({ error: "คุณไม่มีสิทธิ์นำเข้าข้อมูลสำหรับหน่วยบริการนี้" }, { status: 403 });
  }

  const filename = file.name.toLowerCase();
  if (!filename.endsWith(".csv") && !filename.endsWith(".xlsx") && !filename.endsWith(".xls")) {
    return NextResponse.json({ error: "รองรับเฉพาะไฟล์ CSV, XLSX หรือ XLS" }, { status: 400 });
  }
  // SEC-11: ไลบรารีอ่าน Excel มีช่องโหว่ที่ยังไม่มีเวอร์ชันแก้บน npm จึงอ่านใน worker แยก (ดู lib/spreadsheet-parse.ts)
  // และจำกัดขนาดไฟล์และจำนวนแถวไว้ ไม่ให้ไฟล์บีบอัดขนาดใหญ่ (zip bomb) หรือไฟล์หลายล้านแถวทำให้หน่วยความจำหมด
  if (file.size > MAX_IMPORT_BYTES) {
    return NextResponse.json(
      { error: `ไฟล์ใหญ่เกิน ${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} MB กรุณาแบ่งไฟล์แล้วนำเข้าทีละส่วน` },
      { status: 413 }
    );
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "ไฟล์ว่าง กรุณาตรวจสอบไฟล์ที่เลือก" }, { status: 400 });
  }

  let rawRows: ImportRow[];
  try {
    // CSV อ่านด้วยตัวอ่านของระบบ ส่วน Excel อ่านใน worker thread ที่จำกัดเวลาและหน่วยความจำ (lib/spreadsheet-parse.ts)
    rawRows = await parseImportFile(new Uint8Array(await file.arrayBuffer()), filename, MAX_IMPORT_ROWS);
  } catch {
    return NextResponse.json({ error: "ไม่สามารถอ่านไฟล์ CSV หรือ Excel ได้" }, { status: 400 });
  }

  if (rawRows.length === 0) {
    return NextResponse.json({ error: "ไม่พบข้อมูลในไฟล์" }, { status: 400 });
  }
  if (rawRows.length > MAX_IMPORT_ROWS) {
    return NextResponse.json(
      { error: `ไฟล์มีข้อมูลเกิน ${MAX_IMPORT_ROWS.toLocaleString("th-TH")} แถว กรุณาแบ่งไฟล์แล้วนำเข้าทีละส่วน` },
      { status: 413 }
    );
  }
  // หัวคอลัมน์ภาษาไทย (ไฟล์ต้นแบบ) หรือรหัสเดิมก็ได้ — คอลัมน์ที่ไม่รู้จักแจ้งกลับ จะได้ไม่เงียบหายไปโดยผู้ใช้ไม่รู้ตัว
  const { rows, unknownColumns } = normalizeImportRows(rawRows);
  if (!Object.keys(rows[0]).includes("asset_name")) {
    return NextResponse.json({ error: `ไม่พบคอลัมน์ ${importLabelOf("asset_name")} กรุณาใช้ไฟล์ต้นแบบของระบบ (ดาวน์โหลดได้จากหน้าจอนำเข้าข้อมูล)` }, { status: 400 });
  }

  const activeWorkGroups = await selectRows<RowDataPacket & { id: number; work_group_name: string }>(
    "SELECT id, work_group_name FROM facility_work_groups WHERE facility_id = ? AND is_active = 1",
    [facilityId]
  );
  const activeWorkGroupIds = new Set(activeWorkGroups.map((workGroup) => Number(workGroup.id)));
  /** รองรับการกรอก work_group_name แทน work_group_id (เทียบแบบไม่สนตัวพิมพ์และช่องว่าง) */
  const workGroupIdByName = new Map(
    activeWorkGroups.map((workGroup) => [normalizeWorkGroupName(workGroup.work_group_name), Number(workGroup.id)])
  );
  const workGroupNameList = activeWorkGroups.map((workGroup) => workGroup.work_group_name).join(", ");
  // ขั้นตรวจไม่สร้างทะเบียนสำรวจใหม่ (ไม่มีการเขียนข้อมูลในโหมดตรวจ)
  const surveyId = checkOnly ? 0 : await findOrCreateSurvey(facilityId);
  const notDeleted = await assetNotDeletedSql("a");

  // ตรวจทั้งไฟล์ครั้งเดียว: ข้อมูลจำเป็นที่ขาด และข้อมูลซ้ำจากรหัส (ในไฟล์ + ในระบบ)
  const issues = checkImportRows(rows, {
    hasWorkGroups: activeWorkGroupIds.size > 0,
    ...(await loadImportLookups(rows, facilityId, notDeleted)),
  });
  const issueByRow = new Map(issues.map((issue) => [issue.row, issue]));

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let ready = 0;
  const errors: ImportError[] = [];
  const formatIssues: ImportIssue[] = [];

  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 2;
    const issue = issueByRow.get(rowNumber);
    if (issue) {
      skipped += 1;
      errors.push({ row: rowNumber, message: describeImportIssue(issue) });
      continue;
    }
    try {
      const assetId = parsePositiveId(cell(row, "id"), "id");
      let existingAsset: ExistingAssetRow | undefined;
      if (assetId) {
        if (!canUpdate) throw new Error("บัญชีนี้ไม่มีสิทธิ์แก้ไขทรัพย์สิน");
        const existing = await selectRows<ExistingAssetRow>(
          `SELECT a.*, s.facility_id
           FROM information_assets a
           JOIN information_asset_surveys s ON s.id = a.survey_id
           WHERE a.id = ? AND ${notDeleted}
           LIMIT 1`, [assetId]
        );
        existingAsset = existing[0];
        if (!existingAsset) throw new Error("ไม่พบครุภัณฑ์ตามรหัสอ้างอิงในระบบที่ระบุ");
        if (Number(existingAsset.facility_id) !== facilityId) throw new Error("รหัสอ้างอิงในระบบนี้ไม่ได้อยู่ในหน่วยบริการที่เลือก");
        if (!canManageAssetRecord(user, existingAsset.facility_id)) throw new Error("คุณไม่มีสิทธิ์แก้ไขครุภัณฑ์รายการนี้");
      } else if (!canCreate) throw new Error("บัญชีนี้ไม่มีสิทธิ์เพิ่มทรัพย์สิน");
      const workGroupName = cell(row, "work_group_name");
      let workGroupIdFromName: number | undefined;
      if (workGroupName) {
        workGroupIdFromName = workGroupIdByName.get(normalizeWorkGroupName(workGroupName));
        if (!workGroupIdFromName) {
          throw new Error(`ไม่พบกลุ่มงานชื่อ "${workGroupName}" ในหน่วยบริการที่เลือก (กลุ่มงานที่เปิดใช้งาน: ${workGroupNameList || "ยังไม่มี"})`);
        }
      }
      const workGroupId =
        parsePositiveId(cell(row, "work_group_id"), "work_group_id")
        ?? workGroupIdFromName
        ?? existingAsset?.work_group_id
        ?? undefined;
      if (activeWorkGroupIds.size > 0 && !workGroupId) {
        throw new Error(`หน่วยบริการนี้ต้องระบุกลุ่มงาน กรอก work_group_id หรือ work_group_name (กลุ่มงานที่เปิดใช้งาน: ${workGroupNameList})`);
      }
      if (workGroupId && !activeWorkGroupIds.has(workGroupId)) throw new Error("work_group_id ไม่อยู่ในหน่วยบริการที่เลือกหรือถูกปิดใช้งาน");
      const input = buildInput(row, surveyId, workGroupId, user.fullName, existingAsset);
      if (checkOnly) {
        await validateUniqueValues(input, facilityId, assetId);
        ready += 1;
        continue;
      }
      if (assetId && existingAsset) {
        await validateUniqueValues(input, facilityId, assetId);
        // Row change + status history commit together; the audit entry after commit never fails the row.
        await updateAsset(assetId, input, {
          history: {
            fromStatus: existingAsset.current_status ?? "Active",
            toStatus: input.currentStatus ?? existingAsset.current_status ?? "Active",
            note: "นำเข้าข้อมูลจาก CSV",
            changedByUserId: user.id,
            changedBy: user.fullName,
          },
        });
        await writeAuditLogSafe({
          userId: user.id,
          userName: user.fullName,
          action: "update",
          entity: "information_assets",
          entityId: assetId,
          summary: `นำเข้า CSV เพื่อแก้ไขทรัพย์สิน ${input.assetName}${(existingAsset.asset_class || "IT") !== input.assetClass ? ` (เปลี่ยนกลุ่ม ${existingAsset.asset_class || "IT"} → ${input.assetClass})` : ""}`,
          skipDataAlert: true,
        });
        updated += 1;
      } else {
        if (!canCreate) throw new Error("บัญชีนี้ไม่มีสิทธิ์เพิ่มทรัพย์สิน");
        await validateUniqueValues(input, facilityId);
        const result = await createAsset(input, {
          history: { fromStatus: null, toStatus: input.currentStatus ?? "Active", note: "นำเข้าข้อมูลจาก CSV", changedByUserId: user.id, changedBy: user.fullName },
        });
        await writeAuditLogSafe({
          userId: user.id,
          userName: user.fullName,
          action: "create",
          entity: "information_assets",
          entityId: result.insertId,
          summary: `นำเข้า CSV เพื่อสร้างทรัพย์สิน ${input.assetName}`,
          skipDataAlert: true,
        });
        created += 1;
      }
    } catch (error) {
      skipped += 1;
      const message = userFacingError(error, "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ");
      errors.push({ row: rowNumber, message });
      formatIssues.push({ row: rowNumber, assetName: cell(row, "asset_name"), missing: [], duplicates: [], error: message });
    }
  }

  const allIssues = [...issues, ...formatIssues].sort((a, b) => a.row - b.row).slice(0, 500);
  if (checkOnly) {
    return NextResponse.json({ mode: "check", total: rows.length, ready, problems: skipped, issues: allIssues, unknownColumns });
  }

  if (created + updated > 0) {
    revalidatePath("/assets");
    revalidatePath("/");
    revalidatePath(`/facilities/${facilityId}`);
  }

  await notifyTelegramSafe({
    category: "data",
    title: `สรุปการนำเข้าข้อมูล ${filename.endsWith(".csv") ? "CSV" : "Excel"}`,
    details: {
      ผู้ดำเนินการ: user.fullName,
      ไฟล์: file.name,
      รหัสหน่วยบริการ: facilityId,
      จำนวนทั้งหมด: `${rows.length} record`,
      นำเข้าสำเร็จ: `${created + updated} record`,
      เพิ่มใหม่: `${created} record`,
      แก้ไข: `${updated} record`,
      ข้ามหรือไม่สำเร็จ: `${skipped} record`,
    },
  });

  return NextResponse.json({ created, updated, skipped, errors: errors.slice(0, 200), issues: allIssues, unknownColumns });
}
