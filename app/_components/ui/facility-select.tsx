"use client";

import { useMemo } from "react";

import { SearchSelect, type SearchSelectProps } from "@/app/_components/ui/search-select";
import { facilityGroupLabel, sortFacilities } from "@/lib/facility-order";

/**
 * Searchable facility dropdown (combobox) used everywhere a health facility is picked.
 * Always lists facilities in provincial order (สสจ. → สสอ. → รพท. → รพช. → รพ.สต.) grouped by type,
 * with the district on the right; typing searches name, district and type.
 */
export type FacilityOption = { id: number | string; name: string; typecode?: string | null; districtName?: string | null; district_name?: string | null };

type Props = Omit<SearchSelectProps, "options" | "noMatchText"> & {
  facilities: readonly FacilityOption[];
  /** Skip the provincial ordering when the caller already sorted on purpose. */
  keepOrder?: boolean;
};

export function FacilitySelect({ facilities, keepOrder, placeholder = "พิมพ์ค้นหาหน่วยงาน…", ...props }: Props) {
  const options = useMemo(() => {
    const ordered = keepOrder ? [...facilities] : sortFacilities(facilities);
    return ordered.map((facility) => ({
      value: String(facility.id),
      label: facility.name,
      group: facilityGroupLabel(facility),
      hint: facility.districtName ?? facility.district_name ?? "",
    }));
  }, [facilities, keepOrder]);

  return <SearchSelect {...props} options={options} placeholder={placeholder} noMatchText="ไม่พบหน่วยงานที่ตรงกับ" />;
}
