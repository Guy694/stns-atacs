-- ATACS (stn_atacs) — โครงสร้างฐานข้อมูลล่าสุด (ไม่มีข้อมูล)
-- สร้างจาก mysqldump --no-data เมื่อ 2026-12-15 ตรงกับฐานข้อมูลจริงที่ commit 69f3dab
-- ใช้ตั้งฐานข้อมูลใหม่บนเครื่องพัฒนา: ดู docs/DEVELOPMENT.md
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS=0;

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_devices` (
  `id` int NOT NULL AUTO_INCREMENT,
  `facility_id` int NOT NULL,
  `enrollment_id` int DEFAULT NULL,
  `linked_asset_id` int DEFAULT NULL COMMENT 'ผูกกับ information_assets เมื่อต้องการสร้าง/อัปเดต asset อัตโนมัติ',
  `auto_link_disabled` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 = à¸œà¸¹à¹‰à¸”à¸¹à¹à¸¥à¸¢à¸à¹€à¸¥à¸´à¸à¸à¸²à¸£à¸œà¸¹à¸à¸—à¸°à¹€à¸šà¸µà¸¢à¸™à¹€à¸­à¸‡ à¸«à¹‰à¸²à¸¡à¸œà¸¹à¸/à¸ªà¸£à¹‰à¸²à¸‡à¸—à¸°à¹€à¸šà¸µà¸¢à¸™à¸­à¸±à¸•à¹‚à¸™à¸¡à¸±à¸•à¸´',
  `agent_uuid` char(36) COLLATE utf8mb4_general_ci NOT NULL,
  `agent_key_hash` char(64) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'SHA-256 ของ device secret หลัง enroll สำเร็จ',
  `device_fingerprint` char(64) COLLATE utf8mb4_general_ci NOT NULL,
  `hostname` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `serial_number` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `bios_serial` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `device_type` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `manufacturer_brand` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `manufacturer_model` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `operating_system` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `operating_system_version` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `private_ip` varchar(45) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `mac_address` varchar(64) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `current_user` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `cpu_model` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `ram_mb` int DEFAULT NULL,
  `disk_total_gb` int DEFAULT NULL,
  `disk_free_gb` int DEFAULT NULL,
  `disk_used_gb` int DEFAULT NULL,
  `location_detail` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `agent_version` varchar(50) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `status` varchar(50) COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'online',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `first_seen_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_seen_at` datetime DEFAULT NULL,
  `last_reported_at` datetime DEFAULT NULL,
  `raw_payload_json` longtext COLLATE utf8mb4_general_ci,
  `health_json` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci COMMENT 'à¸ªà¸¸à¸‚à¸ à¸²à¸žà¹€à¸„à¸£à¸·à¹ˆà¸­à¸‡à¸¥à¹ˆà¸²à¸ªà¸¸à¸”à¸ˆà¸²à¸ Agent 2.x (JSON à¸—à¸µà¹ˆà¸•à¸£à¸§à¸ˆà¹à¸¥à¹‰à¸§)',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `uninstall_requested_at` datetime DEFAULT NULL COMMENT 'à¹€à¸§à¸¥à¸²à¸—à¸µà¹ˆà¸œà¸¹à¹‰à¸”à¸¹à¹à¸¥à¸ªà¸±à¹ˆà¸‡à¸–à¸­à¸™à¸à¸²à¸£à¸•à¸´à¸”à¸•à¸±à¹‰à¸‡ Agent (NULL = à¹„à¸¡à¹ˆà¸¡à¸µà¸„à¸³à¸ªà¸±à¹ˆà¸‡)',
  `uninstall_requested_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'à¸œà¸¹à¹‰à¸—à¸µà¹ˆà¸ªà¸±à¹ˆà¸‡à¸–à¸­à¸™à¸à¸²à¸£à¸•à¸´à¸”à¸•à¸±à¹‰à¸‡ Agent',
  `uninstalled_at` datetime DEFAULT NULL COMMENT 'à¹€à¸§à¸¥à¸²à¸—à¸µà¹ˆ Agent à¸¢à¸·à¸™à¸¢à¸±à¸™à¸§à¹ˆà¸²à¸–à¸­à¸™à¸à¸²à¸£à¸•à¸´à¸”à¸•à¸±à¹‰à¸‡à¸•à¸±à¸§à¹€à¸­à¸‡à¹à¸¥à¹‰à¸§',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_agent_devices_agent_uuid` (`agent_uuid`),
  UNIQUE KEY `uk_agent_devices_facility_fingerprint` (`facility_id`,`device_fingerprint`),
  KEY `idx_agent_devices_linked_asset_id` (`linked_asset_id`),
  KEY `idx_agent_devices_enrollment_id` (`enrollment_id`),
  KEY `idx_agent_devices_status` (`status`),
  KEY `idx_agent_devices_uninstall` (`uninstalled_at`,`uninstall_requested_at`),
  CONSTRAINT `fk_agent_devices_asset` FOREIGN KEY (`linked_asset_id`) REFERENCES `information_assets` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_agent_devices_enrollment` FOREIGN KEY (`enrollment_id`) REFERENCES `agent_enrollments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_agent_devices_facility` FOREIGN KEY (`facility_id`) REFERENCES `health_facilities` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='ข้อมูล inventory ที่รายงานจาก ATACS Agent';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_enrollments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `facility_id` int NOT NULL COMMENT 'ผูก enrollment token กับหน่วยงานเดียวเสมอ',
  `work_group_id` int DEFAULT NULL COMMENT 'กลุ่มงานของหน่วยงานที่ใช้สร้าง enrollment token',
  `enrollment_name` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ชื่อกำกับชุด token เช่น OPD Ward A',
  `token_hash` char(64) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'SHA-256 ของ enrollment token',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `expires_at` datetime DEFAULT NULL,
  `created_by_user_id` bigint unsigned DEFAULT NULL,
  `last_used_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_agent_enrollments_token_hash` (`token_hash`),
  KEY `idx_agent_enrollments_facility_id` (`facility_id`),
  KEY `idx_agent_enrollments_active` (`is_active`),
  KEY `fk_agent_enrollments_created_by_user` (`created_by_user_id`),
  KEY `idx_agent_enrollments_work_group_id` (`work_group_id`),
  CONSTRAINT `fk_agent_enrollments_created_by_user` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_agent_enrollments_facility` FOREIGN KEY (`facility_id`) REFERENCES `health_facilities` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_agent_enrollments_work_group` FOREIGN KEY (`work_group_id`) REFERENCES `facility_work_groups` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='Enrollment token สำหรับติดตั้ง ATACS Agent ตามหน่วยงาน';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `app_settings` (
  `setting_key` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `setting_value` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_device_types` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'ชื่อประเภท เช่น Server, Firewall, Switch',
  `category` enum('Hardware','Software') COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'Hardware',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `sort_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_asset_device_types_name_category` (`name`,`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='ประเภทอุปกรณ์/ซอฟต์แวร์สารสนเทศ';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_disposal_requests` (
  `id` int NOT NULL AUTO_INCREMENT,
  `asset_id` int NOT NULL,
  `facility_id` int NOT NULL COMMENT 'หน่วยงานเจ้าของ ณ วันที่เสนอ',
  `request_type` varchar(20) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'Disposed=จำหน่าย, Lost=สูญหาย',
  `disposal_method` varchar(30) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'Sale, Exchange, Transfer, Destroy, WriteOff',
  `reason` text COLLATE utf8mb4_general_ci NOT NULL,
  `fact_finding_note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci COMMENT 'ผลการสอบหาข้อเท็จจริง (กรณีสูญหาย)',
  `event_date` date NOT NULL COMMENT 'วันที่ชำรุด/ตรวจพบสูญหาย/เสนอจำหน่าย',
  `purchase_price` decimal(15,2) DEFAULT NULL COMMENT 'ราคาทุน ณ วันที่เสนอ',
  `book_value` decimal(15,2) DEFAULT NULL COMMENT 'มูลค่าสุทธิโดยประมาณ ณ วันที่เสนอ',
  `status` varchar(20) COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'Pending',
  `requested_by_user_id` int DEFAULT NULL,
  `requested_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `requested_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `decided_by_user_id` int DEFAULT NULL,
  `decided_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `decided_at` datetime DEFAULT NULL,
  `decision_note` text COLLATE utf8mb4_general_ci,
  `approval_document_no` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'เลขที่หนังสืออนุมัติ',
  `proceeds_amount` decimal(15,2) DEFAULT NULL COMMENT 'เงินที่ได้รับจากการจำหน่าย',
  `executed_on` date DEFAULT NULL COMMENT 'วันที่ดำเนินการจำหน่ายจริง',
  `execution_document_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'เลขที่ใบเสร็จ/หลักฐานการจำหน่าย',
  `execution_note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci,
  `executed_by_user_id` int DEFAULT NULL,
  `executed_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `executed_recorded_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_disposal_asset` (`asset_id`,`status`,`requested_at`),
  KEY `idx_disposal_facility_status` (`facility_id`,`status`,`requested_at`),
  KEY `idx_disposal_status` (`status`,`requested_at`),
  CONSTRAINT `fk_disposal_asset` FOREIGN KEY (`asset_id`) REFERENCES `information_assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_extensions` (
  `asset_id` int NOT NULL,
  `asset_class` varchar(60) COLLATE utf8mb4_general_ci NOT NULL,
  `subtype_id` int DEFAULT NULL,
  `schema_version` smallint NOT NULL DEFAULT '1',
  `details` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`asset_id`,`asset_class`),
  KEY `idx_extension_subtype_class` (`subtype_id`,`asset_class`),
  CONSTRAINT `fk_extension_asset` FOREIGN KEY (`asset_id`) REFERENCES `information_assets` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_extension_subtype` FOREIGN KEY (`subtype_id`, `asset_class`) REFERENCES `asset_subtypes` (`id`, `asset_class`),
  CONSTRAINT `asset_extensions_chk_1` CHECK (json_valid(`details`))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_inspection_committee` (
  `id` int NOT NULL AUTO_INCREMENT,
  `inspection_id` int NOT NULL,
  `seq` tinyint unsigned NOT NULL COMMENT 'ลำดับ 1 = ประธานกรรมการ',
  `role` varchar(20) COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'member',
  `full_name` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `position` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ตำแหน่ง',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_inspection_committee_seq` (`inspection_id`,`seq`),
  CONSTRAINT `fk_inspection_committee_inspection` FOREIGN KEY (`inspection_id`) REFERENCES `asset_inspections` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_inspection_items` (
  `id` int NOT NULL AUTO_INCREMENT,
  `inspection_id` int NOT NULL,
  `asset_id` int NOT NULL,
  `found` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1=พบ, 0=ไม่พบ',
  `inspection_status` varchar(30) COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'Pending' COMMENT 'Pending, Found, Missing',
  `asset_status` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'สถานะครุภัณฑ์ที่บันทึกตอนตรวจ',
  `found_work_group_id` int DEFAULT NULL COMMENT 'กลุ่มงานที่พบครุภัณฑ์จริงตอนตรวจนับ (อาจต่างจากทะเบียน)',
  `found_location` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ที่ตั้งที่พบจริง (ถ้าต่างจากทะเบียน)',
  `registered_work_group_id` int DEFAULT NULL COMMENT 'กลุ่มงานในทะเบียน ณ เวลาที่ตรวจ',
  `condition_note` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `checked_by` varchar(120) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ผู้ตรวจรายการนี้',
  `checked_at` datetime DEFAULT NULL COMMENT 'เวลาที่ตรวจรายการนี้',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `inspection_id` (`inspection_id`),
  KEY `asset_id` (`asset_id`),
  KEY `idx_asset_inspection_items_status` (`inspection_id`,`inspection_status`),
  CONSTRAINT `asset_inspection_items_ibfk_1` FOREIGN KEY (`inspection_id`) REFERENCES `asset_inspections` (`id`) ON DELETE CASCADE,
  CONSTRAINT `asset_inspection_items_ibfk_2` FOREIGN KEY (`asset_id`) REFERENCES `information_assets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_inspections` (
  `id` int NOT NULL AUTO_INCREMENT,
  `facility_id` int NOT NULL,
  `work_group_id` int DEFAULT NULL COMMENT 'กลุ่มงานที่ตรวจนับ (NULL = ทั้งหน่วยงาน)',
  `round_name` varchar(120) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'ชื่อรอบการตรวจนับ เช่น ตรวจนับ Q1/2569',
  `inspected_by` varchar(120) COLLATE utf8mb4_general_ci NOT NULL,
  `inspected_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `start_date` date DEFAULT NULL COMMENT 'วันที่เริ่มตรวจนับ',
  `end_date` date DEFAULT NULL COMMENT 'วันที่สิ้นสุดการตรวจนับ',
  `note` text COLLATE utf8mb4_general_ci,
  `round_status` varchar(20) COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'Open' COMMENT 'Open=กำลังตรวจ, Closed=ปิดรอบแล้ว',
  `closed_at` datetime DEFAULT NULL,
  `closed_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `committee_order_no` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'เลขที่คำสั่งแต่งตั้งคณะกรรมการตรวจสอบพัสดุ',
  `committee_order_date` date DEFAULT NULL COMMENT 'วันที่ลงนามคำสั่งแต่งตั้ง',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_loans` (
  `id` int NOT NULL AUTO_INCREMENT,
  `asset_id` int NOT NULL,
  `facility_id` int NOT NULL COMMENT 'หน่วยงานเจ้าของ ณ วันที่ยืม',
  `borrower_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `borrower_unit` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'หน่วยงาน/กลุ่มงานของผู้ยืม',
  `borrower_contact` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `purpose` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL,
  `loaned_on` date NOT NULL,
  `due_on` date NOT NULL,
  `status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'OnLoan',
  `returned_on` date DEFAULT NULL,
  `return_condition` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'Good=สภาพปกติ, Damaged=ชำรุด',
  `return_note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci,
  `created_by_user_id` int DEFAULT NULL,
  `created_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `returned_by_user_id` int DEFAULT NULL,
  `returned_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL,
  `returned_recorded_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_loans_asset` (`asset_id`,`status`,`loaned_on`),
  KEY `idx_loans_facility_status` (`facility_id`,`status`,`due_on`),
  CONSTRAINT `fk_loans_asset` FOREIGN KEY (`asset_id`) REFERENCES `information_assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_loan_condition` CHECK (((`return_condition` is null) or (`return_condition` in (_utf8mb4'Good',_utf8mb4'Damaged')))),
  CONSTRAINT `chk_loan_dates` CHECK ((`due_on` >= `loaned_on`)),
  CONSTRAINT `chk_loan_status` CHECK ((`status` in (_utf8mb4'OnLoan',_utf8mb4'Returned',_utf8mb4'Cancelled')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='การยืม-คืนครุภัณฑ์';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_repair_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `repair_id` int NOT NULL,
  `from_status` varchar(20) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `to_status` varchar(20) COLLATE utf8mb4_general_ci NOT NULL,
  `note` text COLLATE utf8mb4_general_ci,
  `changed_by_user_id` int DEFAULT NULL,
  `changed_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `changed_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_repair_logs_repair` (`repair_id`,`changed_at`),
  CONSTRAINT `fk_repair_logs_repair` FOREIGN KEY (`repair_id`) REFERENCES `asset_repairs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='ไทม์ไลน์สถานะงานซ่อม';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_repairs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `asset_id` int NOT NULL,
  `facility_id` int NOT NULL COMMENT 'หน่วยงานเจ้าของ ณ วันที่แจ้ง',
  `problem` text COLLATE utf8mb4_general_ci NOT NULL,
  `priority` varchar(10) COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'Normal',
  `status` varchar(20) COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'Reported',
  `contact` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `reported_by_user_id` int DEFAULT NULL,
  `reported_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `reported_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `status_before` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'สถานะทรัพย์สินก่อนแจ้งซ่อม',
  `assigned_to` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `vendor_name` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `diagnosis` text COLLATE utf8mb4_general_ci,
  `resolution` text COLLATE utf8mb4_general_ci,
  `cost` decimal(15,2) DEFAULT NULL,
  `started_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `updated_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_repairs_asset` (`asset_id`,`status`,`reported_at`),
  KEY `idx_repairs_facility_status` (`facility_id`,`status`,`reported_at`),
  KEY `idx_repairs_status` (`status`,`reported_at`),
  CONSTRAINT `fk_repairs_asset` FOREIGN KEY (`asset_id`) REFERENCES `information_assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_status_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `asset_id` int NOT NULL,
  `from_status` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `to_status` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `note` text COLLATE utf8mb4_general_ci,
  `changed_by_user_id` int DEFAULT NULL,
  `changed_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `changed_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_asset_status_history_asset_changed` (`asset_id`,`changed_at`),
  CONSTRAINT `fk_asset_status_history_asset` FOREIGN KEY (`asset_id`) REFERENCES `information_assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_subtypes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `asset_class` varchar(60) COLLATE utf8mb4_general_ci NOT NULL,
  `name` varchar(150) COLLATE utf8mb4_general_ci NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_asset_subtype_name` (`asset_class`,`name`),
  UNIQUE KEY `uq_asset_subtype_class` (`id`,`asset_class`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `asset_transfers` (
  `id` int NOT NULL AUTO_INCREMENT,
  `asset_id` int NOT NULL,
  `from_survey_id` int DEFAULT NULL,
  `to_survey_id` int NOT NULL,
  `from_facility_id` int DEFAULT NULL,
  `to_facility_id` int NOT NULL,
  `from_work_group_id` int DEFAULT NULL,
  `to_work_group_id` int DEFAULT NULL,
  `from_owner_name` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `to_owner_name` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `from_location_detail` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `to_location_detail` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `reason` text COLLATE utf8mb4_general_ci,
  `document_no` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'เลขที่หนังสือ/ใบโอน',
  `transfer_date` date NOT NULL,
  `transferred_by_user_id` int DEFAULT NULL,
  `transferred_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_asset_transfers_asset` (`asset_id`,`transfer_date`),
  KEY `idx_asset_transfers_to_facility` (`to_facility_id`,`transfer_date`),
  KEY `idx_asset_transfers_from_facility` (`from_facility_id`,`transfer_date`),
  CONSTRAINT `fk_asset_transfers_asset` FOREIGN KEY (`asset_id`) REFERENCES `information_assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='ประวัติการโอนย้ายทรัพย์สิน';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT NULL,
  `user_name` varchar(120) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `action` enum('create','update','delete','transfer','dispose','inspect') COLLATE utf8mb4_general_ci NOT NULL,
  `entity` varchar(60) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'ตาราง เช่น information_assets',
  `entity_id` int DEFAULT NULL,
  `summary` text COLLATE utf8mb4_general_ci COMMENT 'คำอธิบายการเปลี่ยนแปลง',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_created_at` (`created_at`),
  KEY `idx_audit_action_created` (`action`,`created_at`),
  KEY `idx_audit_entity_created` (`entity`,`created_at`),
  KEY `idx_audit_user_created` (`user_name`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `auth_sessions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `session_token_hash` char(64) COLLATE utf8mb4_general_ci NOT NULL,
  `expires_at` datetime NOT NULL,
  `ip_address` varchar(45) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `user_agent` varchar(300) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `login_method` varchar(20) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `last_seen_at` datetime DEFAULT NULL,
  `last_ip` varchar(45) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_auth_sessions_token` (`session_token_hash`),
  KEY `idx_auth_sessions_user_id` (`user_id`),
  KEY `idx_auth_sessions_expires_at` (`expires_at`),
  CONSTRAINT `fk_auth_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='session login ของผู้ใช้งาน';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `facility_work_groups` (
  `id` int NOT NULL AUTO_INCREMENT,
  `facility_id` int NOT NULL COMMENT 'อ้างอิงหน่วยงานจาก health_facilities',
  `work_group_name` varchar(150) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'ชื่อกลุ่มงาน เช่น กลุ่มงานไอที, OPD, งานการเงิน',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `sort_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_facility_work_groups_facility_name` (`facility_id`,`work_group_name`),
  KEY `idx_facility_work_groups_active` (`is_active`),
  CONSTRAINT `fk_facility_work_groups_facility` FOREIGN KEY (`facility_id`) REFERENCES `health_facilities` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='กลุ่มงานของหน่วยงานสำหรับระบุในการติดตั้ง ATACS Agent';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `health_facilities` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'ชื่อสถานพยาบาล',
  `typecode` varchar(50) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'ประเภท เช่น รพ.ทั่วไป, รพ.ชุมชน, รพ.สต., ศสช., สสจ, สสอ., สอน.',
  `changwat` varchar(100) COLLATE utf8mb4_general_ci DEFAULT 'สตูล' COMMENT 'จังหวัด',
  `address` text COLLATE utf8mb4_general_ci NOT NULL COMMENT 'ที่อยู่',
  `tambon` varchar(100) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'ตำบล',
  `lat` decimal(10,6) NOT NULL COMMENT 'ละติจูด',
  `lon` decimal(10,6) NOT NULL COMMENT 'ลองจิจูด',
  `district_name` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ชื่ออำเภอที่ตั้ง',
  `is_active` tinyint(1) DEFAULT '1' COMMENT 'สถานะการใช้งาน',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `asset_code_prefix` varchar(30) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'รหัสหน่วยงานเริ่มต้นสำหรับเลขครุภัณฑ์',
  PRIMARY KEY (`id`),
  KEY `idx_typecode` (`typecode`),
  KEY `idx_location` (`lat`,`lon`),
  KEY `idx_district` (`district_name`),
  KEY `idx_active` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='ข้อมูลสถานพยาบาลในจังหวัดสตูล';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `information_asset_surveys` (
  `id` int NOT NULL AUTO_INCREMENT,
  `facility_id` int NOT NULL COMMENT 'อ้างอิงหน่วยงานจากตาราง health_facilities',
  `survey_title` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ชื่อหัวตาราง เช่น ทะเบียนทรัพย์สินด้านสารสนเทศ-อ.เมืองสตูล',
  `personnel_count` int DEFAULT NULL COMMENT 'จำนวนบุคลากรของหน่วยงานผู้กรอก',
  `survey_date` date DEFAULT NULL COMMENT 'วันที่สำรวจ',
  `notes` text COLLATE utf8mb4_general_ci COMMENT 'หมายเหตุเพิ่มเติมระดับแบบสำรวจ',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_information_asset_surveys_facility_id` (`facility_id`),
  KEY `idx_information_asset_surveys_survey_date` (`survey_date`),
  KEY `idx_surveys_facility` (`facility_id`),
  CONSTRAINT `fk_information_asset_surveys_facility` FOREIGN KEY (`facility_id`) REFERENCES `health_facilities` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='ข้อมูลหัวแบบสำรวจทะเบียนทรัพย์สินสารสนเทศของแต่ละหน่วยบริการ';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `information_assets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `survey_id` int NOT NULL COMMENT 'อ้างอิงหัวแบบสำรวจจาก information_asset_surveys',
  `work_group_id` int DEFAULT NULL COMMENT 'กลุ่มงานเจ้าของทรัพย์สิน',
  `row_no` int DEFAULT NULL COMMENT 'ลำดับจากแบบฟอร์ม',
  `asset_code_prefix` varchar(30) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'รหัสหน่วยงานนำหน้าเลขครุภัณฑ์ เช่น สสจ.',
  `asset_registration_no` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'เลขทะเบียนทรัพย์สินสารสนเทศ',
  `asset_accounting_code` varchar(50) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'รหัสสินทรัพย์ (เช่น เลขสินทรัพย์ GFMIS)',
  `asset_name` varchar(255) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'ชื่อของอุปกรณ์ หรือ เซิร์ฟเวอร์',
  `usage_description` text COLLATE utf8mb4_general_ci COMMENT 'คำอธิบายการใช้งานอุปกรณ์',
  `owner_name` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ผู้รับผิดชอบหรือผู้ดูแลจัดการ',
  `asset_class` varchar(60) COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'IT' COMMENT 'กลุ่มครุภัณฑ์รวม เช่น IT, Office, Medical, Vehicle',
  `asset_category` enum('Hardware','Software') COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'Hardware' COMMENT 'Primary asset category (Hardware/Software)',
  `asset_group` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'กลุ่ม เช่น Hardware, System, Network, Storage',
  `device_type` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ประเภทอุปกรณ์ เช่น Firewall, Windows, Linux หรืออื่นๆ',
  `operating_system` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'Operating System (ระบบปฏิบัติการ)',
  `operating_system_version` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'Operating System Version (เวอร์ชันของระบบปฏิบัติการ)',
  `windows_license_status` enum('Genuine','Pirated') COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'สถานะลิขสิทธิ์ Windows: Genuine=แท้, Pirated=เถื่อน',
  `private_ip` varchar(45) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'Private IP',
  `public_ip` varchar(45) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'Public IP',
  `location_detail` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ที่ตั้ง (Location)',
  `installed_at` date DEFAULT NULL COMMENT 'วันติดตั้ง',
  `last_updated_at` date DEFAULT NULL COMMENT 'วันที่ Update ตามแบบฟอร์ม',
  `current_status` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'สถานะปัจจุบัน เช่น ใช้งานได้, ชำรุด, Inactive',
  `updated_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ชื่อผู้ Update',
  `manufacturer_brand` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ยี่ห้อ',
  `manufacturer_model` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'รุ่น',
  `manufacturer_specification` text COLLATE utf8mb4_general_ci COMMENT 'Specification',
  `serial_number` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'Serial number',
  `asset_image_1_url` varchar(500) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'รูปภาพอุปกรณ์ภาพที่ 1',
  `asset_image_2_url` varchar(500) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'รูปภาพอุปกรณ์ภาพที่ 2',
  `purchase_price` decimal(15,2) DEFAULT NULL COMMENT 'ราคาที่ซื้อ (บาท)',
  `purchase_date` date DEFAULT NULL COMMENT 'วันที่ซื้อ/ได้รับมอบ',
  `purchase_order_no` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'เลขที่สัญญา/ใบสั่งซื้อ/PO',
  `funding_source` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'แหล่งเงิน: Budget, Maintenance, Fund, Donation, Other',
  `money_interface_type` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ประเภทการนำเข้าข้อมูลเงิน: Interface, NonInterface',
  `acquisition_method` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'วิธีได้มา: EBidding, EMarket, Selection, Specific, Donation, Transfer, Other',
  `vendor_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ผู้ขาย/ผู้รับจ้าง/ผู้บริจาค',
  `warranty_end_date` date DEFAULT NULL COMMENT 'วันสิ้นสุดการรับประกัน',
  `unit_name` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'หน่วยนับ เช่น เครื่อง ตัว ชุด',
  `useful_life_years` tinyint unsigned DEFAULT NULL COMMENT 'อายุการใช้งานสำหรับคิดค่าเสื่อม (ปี) กรณีกำหนดต่างจากตาราง',
  `maintenance_start_date` date DEFAULT NULL COMMENT 'วันที่เริ่มสัญญา',
  `maintenance_end_date` date DEFAULT NULL COMMENT 'วันสิ้นสุดสัญญา',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` datetime DEFAULT NULL COMMENT 'à¹€à¸§à¸¥à¸²à¸—à¸µà¹ˆà¸¥à¸š (soft delete) â€” NULL = à¸¢à¸±à¸‡à¸­à¸¢à¸¹à¹ˆà¹ƒà¸™à¸—à¸°à¹€à¸šà¸µà¸¢à¸™',
  `deleted_by_user_id` int DEFAULT NULL COMMENT 'à¸œà¸¹à¹‰à¸¥à¸š (users.id)',
  `deleted_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'à¸Šà¸·à¹ˆà¸­à¸œà¸¹à¹‰à¸¥à¸š',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_information_assets_survey_asset_registration_no` (`survey_id`,`asset_registration_no`),
  KEY `idx_information_assets_row_no` (`row_no`),
  KEY `idx_information_assets_asset_group` (`asset_group`),
  KEY `idx_information_assets_device_type` (`device_type`),
  KEY `idx_information_assets_current_status` (`current_status`),
  KEY `idx_information_assets_serial_number` (`serial_number`),
  KEY `idx_information_assets_asset_category` (`asset_category`),
  KEY `idx_assets_status` (`current_status`),
  KEY `idx_assets_category` (`asset_category`),
  KEY `idx_assets_device_type` (`device_type`),
  KEY `idx_assets_maintenance_end` (`maintenance_end_date`),
  KEY `idx_assets_name` (`asset_name`),
  KEY `idx_assets_registration` (`asset_registration_no`),
  KEY `idx_assets_serial` (`serial_number`),
  KEY `idx_information_assets_work_group_id` (`work_group_id`),
  KEY `idx_information_assets_asset_class` (`asset_class`),
  KEY `idx_information_assets_deleted_at` (`deleted_at`),
  CONSTRAINT `fk_information_assets_survey` FOREIGN KEY (`survey_id`) REFERENCES `information_asset_surveys` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_information_assets_work_group` FOREIGN KEY (`work_group_id`) REFERENCES `facility_work_groups` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='รายการทรัพย์สินสารสนเทศจากแบบสำรวจของหน่วยบริการ';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ip_geo_cache` (
  `ip_address` varchar(45) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `network` varchar(10) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'public | private | unknown',
  `country` varchar(8) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `region` varchar(80) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `city` varchar(80) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `latitude` decimal(9,6) DEFAULT NULL,
  `longitude` decimal(9,6) DEFAULT NULL,
  `isp` varchar(120) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `source` varchar(20) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'lookup | headers | private | failed',
  `looked_up_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ip_address`),
  KEY `idx_ip_geo_looked_up` (`looked_up_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='Approximate IP location cache';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `role_permissions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `role` enum('admin','officer','viewer') COLLATE utf8mb4_general_ci NOT NULL,
  `permission_key` varchar(64) COLLATE utf8mb4_general_ci NOT NULL,
  `is_allowed` tinyint(1) NOT NULL DEFAULT '0',
  `updated_by` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_role_permission` (`role`,`permission_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `security_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `event_type` varchar(100) COLLATE utf8mb4_general_ci NOT NULL,
  `ip_address` varchar(45) COLLATE utf8mb4_general_ci NOT NULL,
  `identity_value` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `request_path` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `detail` varchar(1000) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_security_events_type_ip_created` (`event_type`,`ip_address`,`created_at`),
  KEY `idx_security_events_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='Security events for anomaly and brute-force detection';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `telegram_alert_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `event_key` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_telegram_alert_events_event_key` (`event_key`),
  KEY `idx_telegram_alert_events_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='Event keys used to prevent duplicate Telegram alerts';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `thaid_cid` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'เลขบัตรประชาชนจากการยืนยันตัวตนผ่าน ThaiD (NULL = user ประเภท username/password เท่านั้น)',
  `thaid_cid_hash` char(64) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ค่า HMAC-SHA256 ของเลข ThaiD สำหรับค้นหา/ตรวจซ้ำ',
  `first_name` varchar(150) COLLATE utf8mb4_general_ci NOT NULL,
  `last_name` varchar(150) COLLATE utf8mb4_general_ci NOT NULL,
  `google_sub` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'Google OpenID Connect subject identifier',
  `provider_id_hash` char(64) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'HMAC à¸‚à¸­à¸‡ Provider ID account_id (à¹à¸¢à¸ UAT/PRD)',
  `officer_position` varchar(150) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ตำแหน่งงานของเจ้าหน้าที่',
  `email` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `username` varchar(100) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'ชื่อผู้ใช้สำหรับ login แบบ username/password (ไม่บังคับ)',
  `password_hash` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'password hash (scrypt) สำหรับ login แบบ username/password — NULL หมายถึงยังไม่ได้ตั้งรหัสผ่าน',
  `role` enum('admin','officer','viewer') COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'officer' COMMENT 'บทบาทผู้ใช้ (admin=ผู้ดูแล, officer=เจ้าหน้าที่, viewer=ผู้ดูเท่านั้น)',
  `facility_id` int DEFAULT NULL COMMENT 'หน่วยงานที่สังกัด — ใช้สำหรับ officer / pending user',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `last_login_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `thaid_link_enabled` tinyint(1) NOT NULL DEFAULT '0' COMMENT 'ผู้ดูแลระบบอนุญาตให้บัญชีนี้ผูก ThaiD ครั้งแรกด้วยชื่อ-นามสกุล (0 = ไม่อนุญาต)',
  `thaid_link_expected_hash` char(64) COLLATE utf8mb4_general_ci DEFAULT NULL COMMENT 'HMAC-SHA256 ของเลขบัตรที่ผู้ดูแลระบบบันทึกไว้ล่วงหน้าสำหรับบัญชีนี้',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_users_email` (`email`),
  UNIQUE KEY `uk_users_username` (`username`),
  UNIQUE KEY `uk_users_google_sub` (`google_sub`),
  UNIQUE KEY `uk_users_thaid_cid_hash` (`thaid_cid_hash`),
  UNIQUE KEY `uk_users_provider_id_hash` (`provider_id_hash`),
  KEY `idx_users_facility_id` (`facility_id`),
  CONSTRAINT `fk_users_facility` FOREIGN KEY (`facility_id`) REFERENCES `health_facilities` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `visitor_access_log` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `visited_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ip_address` varchar(45) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  `area` enum('public','staff') COLLATE utf8mb4_general_ci NOT NULL DEFAULT 'public',
  `path` varchar(255) COLLATE utf8mb4_general_ci NOT NULL,
  `referrer_host` varchar(120) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `user_id` bigint unsigned DEFAULT NULL,
  `user_name` varchar(255) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `role` varchar(20) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `device` varchar(20) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `browser` varchar(40) COLLATE utf8mb4_general_ci DEFAULT NULL,
  `is_bot` tinyint(1) NOT NULL DEFAULT '0',
  `user_agent` varchar(300) COLLATE utf8mb4_general_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_visitor_time` (`visited_at`),
  KEY `idx_visitor_ip_time` (`ip_address`,`visited_at`),
  KEY `idx_visitor_user_time` (`user_id`,`visited_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='Page views for the security dashboard (90 days)';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

SET FOREIGN_KEY_CHECKS=1;
