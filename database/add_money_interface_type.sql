-- ประเภทการนำเข้าข้อมูลเงิน (Interface / NonInterface) — ช่องแยกจากแหล่งเงิน จำเป็นทุกรายการ (ตรวจในแอป)
-- Prerequisite: add_registry_completeness.sql (information_assets.funding_source)
-- Repeatable:
--   * ฐานที่เคยรัน add_budget_interface_type.sql (คอลัมน์ budget_interface_type) → เปลี่ยนชื่อเป็น money_interface_type โดยข้อมูลไม่หาย
--   * ฐานที่ยังไม่มี → เพิ่มคอลัมน์ nullable (รายการเดิมว่างไว้ ให้เจ้าหน้าที่เลือกเมื่อแก้ไข)
-- MySQL DDL auto-commits. Take a backup (mysqldump) and check the file is not empty before running.

SET @has_old := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'information_assets' AND COLUMN_NAME = 'budget_interface_type');
SET @has_new := (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'information_assets' AND COLUMN_NAME = 'money_interface_type');
SET @column_def := 'VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NULL COMMENT ''ประเภทการนำเข้าข้อมูลเงิน: Interface, NonInterface''';
SET @sql_money_type := CASE
  WHEN @has_new = 1 THEN 'SELECT ''information_assets.money_interface_type already exists'' AS migration_note'
  WHEN @has_old = 1 THEN CONCAT('ALTER TABLE `information_assets` CHANGE COLUMN `budget_interface_type` `money_interface_type` ', @column_def)
  ELSE CONCAT('ALTER TABLE `information_assets` ADD COLUMN `money_interface_type` ', @column_def, ' AFTER `funding_source`')
END;
PREPARE stmt_money_type FROM @sql_money_type;
EXECUTE stmt_money_type;
DEALLOCATE PREPARE stmt_money_type;
