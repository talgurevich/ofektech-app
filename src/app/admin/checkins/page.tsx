import { createClient } from "@/lib/supabase/server";
import { formatDate, moodLabel } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { ClipboardCheck } from "lucide-react";
import { resolveCohortFilter } from "@/lib/cohort-filter";
import { AdminCohortFilter } from "@/components/admin-cohort-filter";

type BadgeVariant = "destructive" | "warning" | "secondary" | "success";

const MOOD_VARIANTS: Record<number, BadgeVariant> = {
  1: "destructive",
  2: "warning",
  3: "secondary",
  4: "success",
  5: "success",
};

function Field({
  label,
  children,
  wide,
  pre,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
  pre?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={`mt-0.5 text-sm text-foreground ${pre ? "whitespace-pre-wrap" : ""}`}
      >
        {children}
      </dd>
    </div>
  );
}

export default async function AdminCheckinsPage({
  searchParams,
}: {
  searchParams: Promise<{ cohort?: string }>;
}) {
  const supabase = await createClient();
  const filter = await resolveCohortFilter(supabase, (await searchParams).cohort);

  // `!inner` so the cohort filter on the embedded candidate drops the row.
  let query = supabase
    .from("checkins")
    .select(
      "*, candidate:profiles!checkins_candidate_id_fkey!inner(full_name, email, cohort_id)"
    )
    .eq("type", "opening")
    .order("submitted_at", { ascending: false });
  if (filter.cohortId) query = query.eq("candidate.cohort_id", filter.cohortId);
  const { data: checkins } = await query;

  return (
    <>
      <PageHeader
        title="שאלוני פתיחה"
        description={`${checkins?.length || 0} שאלונים במחזור שנבחר`}
        actions={
          <AdminCohortFilter cohorts={filter.cohorts} selected={filter.selected} />
        }
      />

      {!checkins || checkins.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="אין שאלוני פתיחה במחזור שנבחר"
          description="שאלונים יופיעו כאן אחרי שהיזמים ימלאו אותם."
        />
      ) : (
        <div className="rows border-y border-line">
          {checkins.map((c) => {
            const candidate = c.candidate as { full_name: string; email: string } | null;
            return (
              <article key={c.id} className="py-6">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h2 className="text-base font-semibold text-foreground">
                    {candidate?.full_name || candidate?.email || "—"}
                  </h2>
                  <span className="tabular text-sm text-muted-foreground">
                    {formatDate(c.submitted_at || c.period_start)}
                  </span>
                </div>

                <dl className="mt-3 grid gap-x-10 gap-y-3 sm:grid-cols-2">
                  {/* Opening check-in fields */}
                  {c.type === "opening" && (
                    <>
                      {c.venture_name && (
                        <Field label="שם המיזם">
                          <span className="font-medium">{c.venture_name}</span>
                        </Field>
                      )}
                      {c.venture_stage && (
                        <Field label="שלב המיזם">{c.venture_stage}</Field>
                      )}
                      {c.expectations && (
                        <Field label="ציפיות מהתוכנית" wide pre>
                          {c.expectations}
                        </Field>
                      )}
                      {c.most_important_outcome && (
                        <Field label="הכי חשוב לצאת עם" wide>
                          {c.most_important_outcome}
                        </Field>
                      )}
                      {c.main_goal_3m && (
                        <Field label="יעד ל-3 חודשים" wide pre>
                          {c.main_goal_3m}
                        </Field>
                      )}
                      {c.concerns && (
                        <Field label="חששות" wide pre>
                          {c.concerns}
                        </Field>
                      )}
                      {c.team_notes && (
                        <Field label="הערות לצוות" wide pre>
                          {c.team_notes}
                        </Field>
                      )}
                    </>
                  )}

                  {c.mood != null && (
                    <Field label="מצב רוח לקראת התוכנית">
                      <Badge variant={MOOD_VARIANTS[c.mood] ?? "secondary"}>
                        {moodLabel(c.mood)}
                      </Badge>
                    </Field>
                  )}
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
