"use client";

import { usePathname, useRouter } from "next/navigation";
import type { Cohort } from "@/lib/types";
import { ALL_COHORTS } from "@/lib/cohort-filter";

/**
 * Cohort <select> for server-rendered admin pages. Changing it navigates to
 * `?cohort=<id|all>`, which the page resolves with resolveCohortFilter().
 */
export function AdminCohortFilter({
  cohorts,
  selected,
}: {
  cohorts: Pick<Cohort, "id" | "name" | "is_active">[];
  selected: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="flex items-center gap-2">
      <label className="text-xs text-gray-500">מחזור:</label>
      <select
        value={selected}
        onChange={(e) => router.push(`${pathname}?cohort=${e.target.value}`)}
        className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#22c55e]"
      >
        {cohorts.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.is_active ? " · פעיל" : ""}
          </option>
        ))}
        <option value={ALL_COHORTS}>כל המחזורים</option>
      </select>
    </div>
  );
}
