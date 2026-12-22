import { createClient } from "@/lib/supabase/server";
import { EmptyState, PageHeader } from "@/components/ui/page";
import {
  PreDemoFeedbackVentureCard,
  type PreDemoFeedbackRow,
} from "@/components/pre-demo-feedback-venture-card";
import { resolveCohortFilter } from "@/lib/cohort-filter";
import { AdminCohortFilter } from "@/components/admin-cohort-filter";

export default async function AdminPreDemoFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ cohort?: string }>;
}) {
  const supabase = await createClient();
  const filter = await resolveCohortFilter(supabase, (await searchParams).cohort);

  let venturesQuery = supabase.from("ventures").select("id, name").order("name");
  if (filter.cohortId) venturesQuery = venturesQuery.eq("cohort_id", filter.cohortId);

  const [{ data: rowsRaw }, { data: ventures }] = await Promise.all([
    supabase
      .from("pre_demo_feedback")
      .select("*")
      .order("created_at", { ascending: false }),
    venturesQuery,
  ]);

  // Feedback is grouped under the (cohort-filtered) venture list below, so
  // rows for other cohorts' ventures simply never get rendered; only the total
  // in the header needs narrowing.
  const ventureIds = new Set((ventures ?? []).map((v) => v.id));
  const rows = ((rowsRaw ?? []) as PreDemoFeedbackRow[]).filter((r) =>
    ventureIds.has(r.venture_id)
  );

  const byVenture = new Map<string, PreDemoFeedbackRow[]>();
  for (const r of rows) {
    const arr = byVenture.get(r.venture_id) ?? [];
    arr.push(r);
    byVenture.set(r.venture_id, arr);
  }

  const ventureList = (ventures ?? []).sort((a, b) => {
    const ca = byVenture.get(a.id)?.length ?? 0;
    const cb = byVenture.get(b.id)?.length ?? 0;
    return cb - ca;
  });

  const publicUrl = "/pre-demo";

  return (
    <>
      <PageHeader
        title="משוב פרה-דמו"
        description={`משובים שנאספו דרך הקישור הפתוח (${rows.length} סה"כ)`}
        actions={
          <AdminCohortFilter cohorts={filter.cohorts} selected={filter.selected} />
        }
      >
        <p className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="whitespace-nowrap">קישור פתוח:</span>
          <code dir="ltr" className="truncate rounded-full bg-well px-3 py-1 text-xs text-foreground">
            {publicUrl}
          </code>
        </p>
      </PageHeader>

      {ventureList.length === 0 ? (
        <EmptyState
          title="אין מיזמים במחזור שנבחר"
          description="בחרו מחזור אחר כדי לראות את המשובים שלו."
        />
      ) : (
        <div className="space-y-10">
          {ventureList.map((v) => (
            <PreDemoFeedbackVentureCard
              key={v.id}
              ventureName={v.name}
              items={byVenture.get(v.id) ?? []}
            />
          ))}
        </div>
      )}
    </>
  );
}
