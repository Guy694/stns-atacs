-- Migration: เข้าสู่ระบบด้วย Provider ID (Health ID กระทรวงสาธารณสุข)
-- รันซ้ำได้ เก็บเฉพาะ HMAC ของ account_id จาก Provider ID (lib/provider-id.ts) ไม่เก็บค่าดิบหรือเลขบัตร

SET @add_column = (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE `users` ADD COLUMN `provider_id_hash` CHAR(64) NULL DEFAULT NULL COMMENT ''HMAC ของ Provider ID account_id (แยก UAT/PRD)'' AFTER `google_sub`',
    'SELECT 1')
  FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'provider_id_hash'
);
PREPARE stmt FROM @add_column; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @add_key = (
  SELECT IF(COUNT(*) = 0,
    'ALTER TABLE `users` ADD UNIQUE KEY `uk_users_provider_id_hash` (`provider_id_hash`)',
    'SELECT 1')
  FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'users' AND index_name = 'uk_users_provider_id_hash'
);
PREPARE stmt FROM @add_key; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- บัญชีที่สมัครด้วย Provider ID อย่างเดียวต้องผ่าน CHECK ตัวระบุตัวตน (ปรับเฉพาะฐานที่มี CHECK นี้อยู่แล้ว)
SET @has_check = (
  SELECT COUNT(*) FROM information_schema.table_constraints
  WHERE constraint_schema = DATABASE() AND table_name = 'users' AND constraint_name = 'chk_users_identity'
);
SET @stmt = IF(@has_check > 0, 'ALTER TABLE `users` DROP CHECK `chk_users_identity`', 'SELECT 1');
PREPARE stmt FROM @stmt; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @stmt = IF(@has_check > 0,
  'ALTER TABLE `users` ADD CONSTRAINT `chk_users_identity` CHECK (`thaid_cid` IS NOT NULL OR `username` IS NOT NULL OR `google_sub` IS NOT NULL OR `provider_id_hash` IS NOT NULL)',
  'SELECT 1');
PREPARE stmt FROM @stmt; EXECUTE stmt; DEALLOCATE PREPARE stmt;
