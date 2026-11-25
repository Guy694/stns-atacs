"use client";

import { useMemo } from "react";

import { SearchSelect, type SearchSelectProps } from "@/app/_components/ui/search-select";

/**
 * Searchable work-group dropdown (กลุ่มงาน) — same look and behaviour as FacilitySelect.
 * Props are plain data so server components (filter forms, inspection rows) can render it too.
 */
export type WorkGroupOption = { id: number | string; workGroupName: string; count?: number; /** e.g. the facility name when groups of several facilities are listed */ detail?: string | null };

type Props = Omit<SearchSelectProps, "options" | "noMatchText"> & {
  workGroups: readonly WorkGroupOption[];
  /** The asset's registered work group: marked on the right (e.g. "ตามทะเบียน"). */
  registeredId?: number | string | null;
  registeredHint?: string;
};

export function WorkGroupSelect({ workGroups, registeredId, registeredHint = "ตามทะเบียน", placeholder = "พิมพ์ค้นหากลุ่มงาน…", ...props }: Props) {
  const options = useMemo(
    () =>
      workGroups.map((group) => {
        const hints = [
          group.detail ?? "",
          registeredId != null && String(group.id) === String(registeredId) ? registeredHint : "",
          group.count !== undefined ? `${group.count.toLocaleString("th-TH")} รายการ` : "",
        ].filter(Boolean);
        return { value: String(group.id), label: group.workGroupName, hint: hints.join(" · ") };
      }),
    [workGroups, registeredId, registeredHint]
  );

  return <SearchSelect {...props} options={options} placeholder={placeholder} noMatchText="ไม่พบกลุ่มงานที่ตรงกับ" />;
}
