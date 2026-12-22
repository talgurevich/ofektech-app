import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Section } from "@/components/ui/page";
import { resolveCohortFilter } from "@/lib/cohort-filter";
import { AdminCohortFilter } from "@/components/admin-cohort-filter";

type BadgeVariant = "destructive" | "warning" | "secondary" | "success";

const RATING_VARIANTS: Record<number, BadgeVariant> = {
  1: "destructive",
  2: "warning",
  3: "secondary",
  4: "success",
  5: "success",
};

const RATING_KEYS = [
  { key: "rating_focus", label: "מיקוד" },
  { key: "rating_progress", label: "התקדמות" },
  { key: "rating_preparedness", label: "מוכנות" },
  { key: "rating_initiative", label: "יוזמה" },
  { key: "rating_followthrough", label: "יישום" },
];

export default async function AdminFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ cohort?: string }>;
}) {
  const supabase = await createClient();
  const filter = await resolveCohortFilter(supabase, (await searchParams).cohort);

  // Lecture feedback belongs to the lecture's cohort; session feedback to the
  // venture's. `!inner` on the embedded rows makes the cohort filter drop rows.
  let lectureQuery = supabase
    .from("lecture_feedback")
    .select("*, lecture:lectures!inner(title, scheduled_date, cohort_id)")
    .order("submitted_at", { ascending: false });
  if (filter.cohortId) {
    lectureQuery = lectureQuery.eq("lecture.cohort_id", filter.cohortId);
  }

  let sessionQuery = supabase
    .from("session_feedback")
    .select(
      "*, session:mentor_sessions!inner(session_date, venture:ventures!inner(name, cohort_id), mentor:profiles!mentor_sessions_mentor_id_fkey(full_name)), submitter:profiles!session_feedback_submitted_by_fkey(full_name, email)"
    )
    .order("submitted_at", { ascending: false });
  if (filter.cohortId) {
    sessionQuery = sessionQuery.eq("session.venture.cohort_id", filter.cohortId);
  }

  const [{ data: lectureFeedback }, { data: sessionFeedback }] = await Promise.all([
    lectureQuery,
    sessionQuery,
  ]);

  return (
    <>
      <PageHeader
        title="כל המשובים"
        actions={
          <AdminCohortFilter cohorts={filter.cohorts} selected={filter.selected} />
        }
      />

      <div>
      {/* Session Feedback */}
      <Section
        title={`משובי פגישות מנטורינג (${sessionFeedback?.length || 0})`}
      >
        {!sessionFeedback || sessionFeedback.length === 0 ? (
          <EmptyState
            title="אין משובים עדיין"
            description="משובים על פגישות מנטורינג יופיעו כאן אחרי שיוגשו."
          />
        ) : (
          <div className="rows border-y border-line">
            {sessionFeedback.map((fb) => {
              const session = fb.session as {
                session_date: string;
                venture: { name: string } | null;
                mentor: { full_name: string } | null;
              } | null;
              const submitter = fb.submitter as { full_name: string; email: string } | null;
              const isMentor = fb.role === "mentor";

              return (
                <article key={fb.id} className="py-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h3 className="text-sm font-semibold text-foreground">
                      {session?.venture?.name || "מיזם"} ↔ {session?.mentor?.full_name || "מנטור"}
                      {session?.session_date && (
                        <span className="tabular ms-2 font-normal text-muted-foreground">
                          {formatDate(session.session_date)}
                        </span>
                      )}
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        {submitter?.full_name || submitter?.email}
                      </span>
                      <Badge variant={isMentor ? "ink" : "success"}>
                        {isMentor ? "מנטור" : "יזם/ית"}
                      </Badge>
                    </div>
                  </div>

                  {/* Ratings */}
                  {isMentor && (
                    <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                      {RATING_KEYS.map((r) => {
                        const val = fb[r.key] as number | null;
                        if (!val) return null;
                        return (
                          <div key={r.key} className="flex items-center gap-1.5">
                            <dt className="text-xs text-muted-foreground">{r.label}</dt>
                            <dd>
                              <Badge
                                variant={RATING_VARIANTS[val] ?? "secondary"}
                                className="tabular"
                              >
                                {val}/5
                              </Badge>
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  )}

                  {fb.content && (
                    <p className="mt-3 max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                      {fb.content}
                    </p>
                  )}

                  <p className="tabular mt-2 text-xs text-muted-foreground">
                    הוגש {formatDate(fb.submitted_at)}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </Section>

      {/* Lecture Feedback */}
      <Section title={`משובי הרצאות (${lectureFeedback?.length || 0})`}>
        {!lectureFeedback || lectureFeedback.length === 0 ? (
          <EmptyState
            title="אין משובים עדיין"
            description="משובים על הרצאות יופיעו כאן אחרי שיוגשו."
          />
        ) : (
          <div className="rows border-y border-line">
            {lectureFeedback.map((fb) => {
              const lecture = fb.lecture as { title: string; scheduled_date: string } | null;
              return (
                <article key={fb.id} className="py-5">
                  <h3 className="text-sm font-semibold text-foreground">
                    {lecture?.title || "הרצאה"}
                    {lecture?.scheduled_date && (
                      <span className="tabular ms-2 font-normal text-muted-foreground">
                        {formatDate(lecture.scheduled_date)}
                      </span>
                    )}
                  </h3>
                  <p className="mt-2 max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                    {fb.content}
                  </p>
                  <p className="tabular mt-2 text-xs text-muted-foreground">
                    הוגש {formatDate(fb.submitted_at)}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </Section>
      </div>
    </>
  );
}
