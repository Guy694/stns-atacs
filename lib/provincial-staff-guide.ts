import "server-only";

import { cache } from "react";

import { getFacilityAgentContext } from "@/lib/facility-work-groups";

export const getGuideFacility = cache(async (id?: number | null) => {
  if (!id || !Number.isSafeInteger(id) || id < 1) return null;
  try {
    return await getFacilityAgentContext(id);
  } catch (error) {
    console.error("[provincial-staff-guide] facility lookup failed", error);
    return null;
  }
});
