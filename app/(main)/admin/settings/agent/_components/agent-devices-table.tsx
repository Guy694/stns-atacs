"use client";

import { useMemo } from "react";

import { DataTable, type DataTableColumn, type DataTableRow } from "@/app/_components/ui/data-table-client";
import { StatusBadge } from "@/app/_components/ui/status-badge";
import type { AssetSelectOption } from "@/lib/assets";
import { formatThaiDateTime } from "@/lib/date-format";

import { AgentDeviceLifecycleCell, AgentLifecycleStatus, type AgentLifecycleDevice } from "./agent-device-lifecycle-cell";
import { AgentDeviceLinkCell } from "./agent-device-link-cell";
import { formatRelativeThai } from "./relative-time";

export type AgentDeviceRow = AgentLifecycleDevice & {
  facilityId: number;
  facilityName: string;
  facilityTypecode: string | null;
  deviceType: string | null;
  serialNumber: string | null;
  privateIp: string | null;
  status: string;
  lastSeenAt: string | null;
  diskTotalGb: number | null;
  diskFreeGb: number | null;
  linkedAssetId: number | null;
  linkedAssetName: string | null;
  linkedAssetRegistrationNo: string | null;
  autoLinkDisabled: boolean;
};

function diskLabel(device: AgentDeviceRow) {
  if (device.diskTotalGb == null) return null;
  const total = device.diskTotalGb.toLocaleString("th-TH", { maximumFractionDigits: 0 });
  if (device.diskFreeGb == null) return `ดิสก์ ${total} GB`;
  return `ดิสก์ว่าง ${device.diskFreeGb.toLocaleString("th-TH", { maximumFractionDigits: 0 })}/${total} GB`;
}

const COLUMNS: DataTableColumn[] = [
  { id: "host", header: "เครื่อง", className: "min-w-52" },
  { id: "facility", header: "หน่วยงาน", className: "min-w-44" },
  { id: "os", header: "ระบบปฏิบัติการ / IP", className: "min-w-52" },
  { id: "asset", header: "ทะเบียนที่ผูก", className: "min-w-48" },
  { id: "seen", header: "สถานะ / ล่าสุด", firstDesc: true, className: "min-w-40" },
  { id: "actions", header: "การจัดการ", align: "right", sortable: false, className: "min-w-36" },
];

function statusLabel(device: AgentDeviceRow) {
  if (!device.isActive) return "ถอน/ลบออกจากระบบแล้ว";
  return device.status === "online" ? "ออนไลน์" : "ออฟไลน์";
}

export function AgentDevicesTable({
  devices,
  assets,
  canManage,
  nowMs,
}: {
  devices: AgentDeviceRow[];
  assets: AssetSelectOption[];
  canManage: boolean;
  nowMs: number;
}) {
  const multiFacility = new Set(devices.map((device) => device.facilityId)).size > 1;
  const rows = useMemo<DataTableRow[]>(() => devices.map((device) => {
    const disk = diskLabel(device);
    const host = device.hostname ?? `Device #${device.id}`;
    const seen = (
      <>
        {device.isActive ? (
          <StatusBadge tone={device.status === "online" ? "success" : "warning"}>{device.status === "online" ? "ออนไลน์" : "ออฟไลน์"}</StatusBadge>
        ) : null}
        <p className="mt-1 whitespace-nowrap text-xs text-[var(--muted)]" title={device.lastSeenAt ? formatThaiDateTime(device.lastSeenAt) : undefined}>
          {device.lastSeenAt ? formatRelativeThai(device.lastSeenAt, nowMs) : "ยังไม่รายงาน"}
        </p>
        <AgentLifecycleStatus device={device} />
      </>
    );
    const link = (
      <AgentDeviceLinkCell
        deviceId={device.id}
        facilityId={device.facilityId}
        linkedAssetId={device.linkedAssetId}
        linkedAssetName={device.linkedAssetName}
        linkedAssetRegistrationNo={device.linkedAssetRegistrationNo}
        autoLinkDisabled={device.autoLinkDisabled}
        assets={assets}
      />
    );
    return {
      id: device.id,
      // IP ค้นหาได้เหมือนเดิม แต่ไม่อยู่ในไฟล์ CSV
      search: [host, device.privateIp, device.serialNumber, device.operatingSystem, device.facilityName, device.linkedAssetRegistrationNo, device.linkedAssetName, device.agentVersion].filter(Boolean).join(" "),
      filter: { facility: device.facilityName, status: statusLabel(device) },
      sort: { host, facility: device.facilityName, os: device.operatingSystem ?? "", asset: device.linkedAssetRegistrationNo ?? "", seen: device.lastSeenAt ?? "" },
      csv: [host, device.facilityName, device.operatingSystem ?? "", device.agentVersion ?? "", device.serialNumber ?? "", device.linkedAssetRegistrationNo ?? "", statusLabel(device), device.lastSeenAt ? formatThaiDateTime(device.lastSeenAt) : ""],
      cells: {
        host: (
          <>
            <p className="break-words font-medium">{host}</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Agent {device.agentVersion ?? "-"} · {device.deviceType ?? "Computer"}
              {device.serialNumber ? <> · <span className="font-mono">S/N {device.serialNumber}</span></> : null}
            </p>
          </>
        ),
        facility: <span className="text-[var(--muted)]">{device.facilityName}</span>,
        os: (
          <>
            <p className="line-clamp-2">{device.operatingSystem ?? "-"}</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              <span className="font-mono">{device.privateIp ?? "-"}</span>
              {disk ? <> · {disk}</> : null}
            </p>
          </>
        ),
        asset: link,
        seen,
        actions: <AgentDeviceLifecycleCell canManage={canManage} device={device} />,
      },
    };
  }), [devices, assets, canManage, nowMs]);

  return (
    <DataTable
      bare
      caption="รายการเครื่องที่ติดตั้ง ATACS Agent"
      columns={COLUMNS}
      rows={rows}
      initialSort={{ key: "seen", dir: "desc" }}
      searchPlaceholder="ชื่อเครื่อง, IP, S/N, เลขทะเบียน…"
      filters={[
        ...(multiFacility ? [{ id: "facility", label: "หน่วยงาน", searchable: true }] : []),
        { id: "status", label: "สถานะ" },
      ]}
      csvName="เครื่อง-ATACS-Agent"
      csvHeaders={["เครื่อง", "หน่วยงาน", "ระบบปฏิบัติการ", "เวอร์ชัน Agent", "S/N", "ทะเบียนที่ผูก", "สถานะ", "ส่งข้อมูลล่าสุด"]}
      emptyText={devices.length === 0 ? "ยังไม่มีเครื่องที่ลงทะเบียน — คัดลอกคำสั่งติดตั้งด้านบนไปรันที่เครื่องปลายทาง" : "ไม่พบเครื่องที่ตรงกับตัวกรอง"}
    />
  );
}
