"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Cohort } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Section, Rows, EmptyState } from "@/components/ui/page";
import { ListSkeleton } from "@/components/skeletons";
import { GraduationCap, Briefcase, ChevronLeft } from "lucide-react";
import { ProfileAvatar } from "@/components/profile-avatar";

type CandidateRow = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  cohort_id: string | null;
  cohort: { name: string } | null;
  venture: { name: string } | null;
};

const UNASSIGNED_KEY = "__unassigned__";

export default function AdminCandidatesPage() {
  const supabase = createClient();
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [filterCohortId, setFilterCohortId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [{ data: candidateData }, { data: cohortData }] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "id, email, full_name, avatar_url, cohort_id, cohort:cohorts(name), venture:ventures(name)"
          )
          .eq("role", "candidate")
          .order("full_name", { ascending: true }),
        supabase
          .from("cohorts")
          .select("*")
          .order("created_at", { ascending: true }),
      ]);
      if (candidateData) setCandidates(candidateData as unknown as CandidateRow[]);
      if (cohortData) setCohorts(cohortData);
      setLoading(false);
    }
    load();
  }, [supabase]);

  const visibleCandidates = filterCohortId
    ? candidates.filter((c) => (c.cohort_id || UNASSIGNED_KEY) === filterCohortId)
    : candidates;

  type CohortGroup = {
    key: string;
    title: string;
    isActive: boolean;
    candidates: CandidateRow[];
  };

  const groupedCandidates: CohortGroup[] = (() => {
    if (filterCohortId) {
      return [
        {
          key: filterCohortId,
          title: "",
          isActive: false,
          candidates: visibleCandidates,
        },
      ];
    }
    const groups = new Map<string, CohortGroup>();
    for (const c of visibleCandidates) {
      const cohort = cohorts.find((co) => co.id === c.cohort_id);
      const key = c.cohort_id || UNASSIGNED_KEY;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          title: cohort?.name || c.cohort?.name || "ללא מחזור",
          isActive: !!cohort?.is_active,
          candidates: [],
        });
      }
      groups.get(key)!.candidates.push(c);
    }
    return Array.from(groups.values()).sort((a, b) => {
      if (a.key === UNASSIGNED_KEY) return 1;
      if (b.key === UNASSIGNED_KEY) return -1;
      if (a.isActive && !b.isActive) return -1;
      if (!a.isActive && b.isActive) return 1;
      return a.title.localeCompare(b.title, "he");
    });
  })();
  const showGroupHeaders = !filterCohortId && groupedCandidates.length > 0;

  if (loading) {
    return <ListSkeleton bare action={false} filters rows={8} />;
  }

  return (
    <>
      <PageHeader
        title="חניכים"
        description={`${candidates.length} חניכים בתוכנית`}
      >
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          מחזור:
          <select
            value={filterCohortId}
            onChange={(e) => setFilterCohortId(e.target.value)}
            className="h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            <option value="">כל המחזורים</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.is_active ? " · פעיל" : ""}
              </option>
            ))}
            <option value={UNASSIGNED_KEY}>ללא מחזור</option>
          </select>
        </label>
      </PageHeader>

      {visibleCandidates.length === 0 && candidates.length > 0 && (
        <EmptyState
          icon={GraduationCap}
          title="אין חניכים במחזור שנבחר"
          description="בחרו מחזור אחר או הציגו את כל המחזורים."
        />
      )}

      {visibleCandidates.length > 0 &&
        groupedCandidates.map((group) => (
          <Section
            key={group.key}
            title={
              showGroupHeaders ? (
                <span className="inline-flex flex-wrap items-center gap-2">
                  {group.title}
                  {group.isActive && <Badge variant="success">פעיל</Badge>}
                  <span className="tabular text-sm font-normal text-muted-foreground">
                    {group.candidates.length} חניכים
                  </span>
                </span>
              ) : undefined
            }
          >
            <Rows>
              {group.candidates.map((c) => {
                const cohortName = c.cohort?.name;
                const ventureName = c.venture?.name;

                return (
                  <Link
                    key={c.id}
                    href={`/admin/candidates/${c.id}`}
                    className="flex items-center gap-3 px-1 py-3 transition-colors hover:bg-muted"
                  >
                    <ProfileAvatar
                      fullName={c.full_name}
                      email={c.email}
                      avatarUrl={c.avatar_url}
                      size={36}
                      tone="green"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {c.full_name || "ללא שם"}
                      </p>
                      <p
                        className="truncate text-start text-xs text-muted-foreground"
                        dir="ltr"
                      >
                        {c.email}
                      </p>
                    </div>
                    <div className="hidden min-w-0 shrink items-center gap-1.5 sm:flex">
                      {ventureName && (
                        <Badge variant="ink">
                          <Briefcase />
                          {ventureName}
                        </Badge>
                      )}
                      {cohortName && <Badge variant="success">{cohortName}</Badge>}
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand-ink">
                      צפייה
                      <ChevronLeft className="size-3.5" />
                    </span>
                  </Link>
                );
              })}
            </Rows>
          </Section>
        ))}

      {candidates.length === 0 && (
        <EmptyState
          icon={GraduationCap}
          title="אין חניכים עדיין"
          description="חניכים שיתווספו במסך ניהול המשתמשים יופיעו כאן."
        />
      )}
    </>
  );
}
