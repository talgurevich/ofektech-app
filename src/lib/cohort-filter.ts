import type { SupabaseClient } from "@supabase/supabase-js";
import type { Cohort } from "@/lib/types";

// Cohort filter for admin list pages, driven by a `?cohort=` search param.
// No param (or an unknown one) means the active cohort, so day-to-day admin
// views only show the running programme; `?cohort=all` shows everything.

export const ALL_COHORTS = "all";

export type CohortFilter = {
  cohorts: Cohort[];
  /** The selected option value: a cohort id or ALL_COHORTS. */
  selected: string;
  /** The cohort id to filter by, or null for no filtering. */
  cohortId: string | null;
};

export async function resolveCohortFilter(
  supabase: SupabaseClient,
  param: string | string[] | undefined
): Promise<CohortFilter> {
  const { data } = await supabase
    .from("cohorts")
    .select("*")
    .order("created_at", { ascending: true });
  const cohorts = (data ?? []) as Cohort[];
  const raw = Array.isArray(param) ? param[0] : param;

  let selected: string;
  if (raw === ALL_COHORTS) {
    selected = ALL_COHORTS;
  } else if (raw && cohorts.some((c) => c.id === raw)) {
    selected = raw;
  } else {
    selected = cohorts.find((c) => c.is_active)?.id ?? ALL_COHORTS;
  }

  return {
    cohorts,
    selected,
    cohortId: selected === ALL_COHORTS ? null : selected,
  };
}
