import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import {
  EmptyState,
  PageHeader,
  Stat,
  StatStrip,
} from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { ClipboardCheck } from "lucide-react";
import {
  clarityLabel,
  pilotLabel,
  prototypeLabel,
} from "@/lib/ending-checkin";
import { resolveCohortFilter } from "@/lib/cohort-filter";
import { AdminCohortFilter } from "@/components/admin-cohort-filter";

type BadgeVariant = "destructive" | "warning" | "secondary" | "success";

const CLARITY_VARIANTS: Record<number, BadgeVariant> = {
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
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2 lg:col-span-4" : undefined}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

export default async function AdminEndingCheckinsPage({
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
      "*, candidate:profiles!checkins_candidate_id_fkey!inner(full_name, email, cohort_id, venture:ventures(name))"
    )
    .eq("type", "ending")
    .order("submitted_at", { ascending: false });
  if (filter.cohortId) query = query.eq("candidate.cohort_id", filter.cohortId);
  const { data: checkins } = await query;

  const rows = checkins || [];
  const withPrototype = rows.filter((c) => c.has_prototype && c.has_prototype !== "no").length;
  const withPilot = rows.filter((c) => c.pilot_status === "yes_pilot").length;
  const clarityValues = rows.map((c) => c.value_prop_clarity).filter((v): v is number => v != null);
  const avgClarity = clarityValues.length
    ? (clarityValues.reduce((a, b) => a + b, 0) / clarityValues.length).toFixed(1)
    : null;
  const totalCustomers = rows.reduce((sum, c) => sum + (c.customers_spoken ?? 0), 0);

  return (
    <>
      <PageHeader
        title="שאלוני סיכום"
        description={`${rows.length} שאלונים במחזור שנבחר`}
        actions={
          <AdminCohortFilter cohorts={filter.cohorts} selected={filter.selected} />
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="אין שאלוני סיכום במחזור שנבחר"
          description="שאלונים יופיעו כאן אחרי שהיזמים ימלאו אותם."
        />
      ) : (
        <>
          <StatStrip className="mb-10">
            <Stat label="יש מוצר / אב-טיפוס" value={`${withPrototype}/${rows.length}`} />
            <Stat label="הגיעו לפיילוט" value={`${withPilot}/${rows.length}`} />
            <Stat label="סה״כ שיחות עם לקוחות" value={totalCustomers} />
            <Stat
              label="בהירות הצעת ערך (ממוצע)"
              value={avgClarity ? `${avgClarity}/5` : "—"}
            />
          </StatStrip>

          <div className="rows border-y border-line">
            {rows.map((c) => {
              const candidate = c.candidate as {
                full_name: string;
                email: string;
                venture: { name: string } | { name: string }[] | null;
              } | null;
              const venture = Array.isArray(candidate?.venture)
                ? candidate?.venture[0]
                : candidate?.venture;
              return (
                <article key={c.id} className="py-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h2 className="text-base font-semibold text-foreground">
                      {candidate?.full_name || candidate?.email || "—"}
                      {venture?.name && (
                        <span className="ms-2 text-sm font-normal text-muted-foreground">
                          · {venture.name}
                        </span>
                      )}
                    </h2>
                    <span className="tabular text-sm text-muted-foreground">
                      {formatDate(c.submitted_at || c.period_start)}
                    </span>
                  </div>

                  <dl className="mt-3 grid gap-x-10 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="מוצר / אב-טיפוס להצגה">
                      {prototypeLabel(c.has_prototype) || "—"}
                    </Field>
                    <Field label="שיחות עם לקוחות / משתמשים">
                      <span className="tabular">{c.customers_spoken ?? "—"}</span>
                    </Field>
                    <Field label="פיילוט בשטח">
                      {pilotLabel(c.pilot_status) || "—"}
                    </Field>
                    <Field label="בהירות הצעת הערך והבידול">
                      {c.value_prop_clarity != null ? (
                        <Badge
                          variant={
                            CLARITY_VARIANTS[c.value_prop_clarity] ?? "secondary"
                          }
                        >
                          {c.value_prop_clarity}/5 · {clarityLabel(c.value_prop_clarity)}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </Field>
                    {c.team_notes && (
                      <Field label="הערות לצוות" wide>
                        <span className="font-normal whitespace-pre-wrap">
                          {c.team_notes}
                        </span>
                      </Field>
                    )}
                  </dl>
                </article>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
