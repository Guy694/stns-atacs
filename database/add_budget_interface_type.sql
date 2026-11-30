-- ประเภทการนำเข้าข้อมูลเงิน (Interface / NonInterface) — ใช้เฉพาะทรัพย์สินที่แหล่งเงิน = เงินงบประมาณ (Budget)
-- Prerequisite: add_registry_completeness.sql (information_assets.funding_source)
-- Additive and repeatable: adds one nullable column only; no existing row is changed.
-- รายการเดิมที่เป็นเงินงบประมาณจะว่างไว้ ให้เจ้าหน้าที่เลือกเอง (หน้าตรวจความครบถ้วนแสดงว่ายังไม่ระบุ)
-- MySQL DDL auto-commits. Take a backup (mysqldump) and check the file is not empty before running.

SET @has_budget_type := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'information_assets' AND COLUMN_NAME = 'budget_interface_type');
SET @sql_budget_type := IF(@has_budget_type = 0, 'ALTER TABLE `information_assets` ADD COLUMN `budget_interface_type` VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NULL COMMENT ''ประเภทการนำเข้าข้อมูลเงิน (เฉพาะเงินงบประมาณ): Interface, NonInterface'' AFTER `funding_source`', 'SELECT ''information_assets.budget_interface_type already exists'' AS migration_note');
PREPARE stmt_budget_type FROM @sql_budget_type;
EXECUTE stmt_budget_type;
DEALLOCATE PREPARE stmt_budget_type;
