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
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      מחזור:
      <select
        value={selected}
        onChange={(e) => router.push(`${pathname}?cohort=${e.target.value}`)}
        className="h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        {cohorts.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.is_active ? " · פעיל" : ""}
          </option>
        ))}
        <option value={ALL_COHORTS}>כל המחזורים</option>
      </select>
    </label>
  );
}
