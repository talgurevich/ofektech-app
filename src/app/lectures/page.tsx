import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Page, PageHeader, Section, Rows, EmptyState } from "@/components/ui/page";
import {
  CheckCircle2,
  ChevronDown,
  Mic2,
  Video,
  MapPin,
  FileText,
  ExternalLink,
  Paperclip,
  PencilLine,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { LectureResourcesSection } from "@/components/lecture-resources-section";
import { LectureNotes } from "@/components/lecture-notes";

export default async function LecturesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, cohort_id")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/not-registered");

  // Admins manage lectures elsewhere.
  if (profile.role === "admin") redirect("/admin/lectures");

  const today = new Date().toISOString().split("T")[0];

  // Determine which cohort(s) to show:
  //   - visitor: all cohorts (global)
  //   - candidate: own cohort
  //   - mentor: any cohort they have a venture assignment in
  let lecturesQuery = supabase
    .from("lectures")
    .select("*, cohort:cohorts(id, name, is_active, created_at)")
    .order("scheduled_date", { ascending: true });

  if (profile.role === "candidate") {
    if (!profile.cohort_id) {
      // No cohort = no lectures (RLS would block anyway).
      lecturesQuery = lecturesQuery.eq("cohort_id", "00000000-0000-0000-0000-000000000000");
    } else {
      lecturesQuery = lecturesQuery.eq("cohort_id", profile.cohort_id);
    }
  } else if (profile.role === "mentor") {
    const { data: assignments } = await supabase
      .from("mentor_assignments")
      .select("venture:ventures(cohort_id)")
      .eq("mentor_id", user.id);
    const cohortIds = Array.from(
      new Set(
        (assignments || [])
          .map((a) => {
            const v = a.venture as
              | { cohort_id: string | null }
              | { cohort_id: string | null }[]
              | null;
            if (!v) return null;
            if (Array.isArray(v)) return v[0]?.cohort_id ?? null;
            return v.cohort_id ?? null;
          })
          .filter((c): c is string => !!c)
      )
    );
    if (cohortIds.length === 0) {
      lecturesQuery = lecturesQuery.eq("cohort_id", "00000000-0000-0000-0000-000000000000");
    } else {
      lecturesQuery = lecturesQuery.in("cohort_id", cohortIds);
    }
  }

  const { data: lectures } = await lecturesQuery;

  const { data: lectureFeedback } = await supabase
    .from("lecture_feedback")
    .select("lecture_id")
    .eq("candidate_id", user.id);

  const submittedLectureIds = new Set(
    lectureFeedback?.map((f) => f.lecture_id) || []
  );

  const isCandidate = profile.role === "candidate";

  // Group lectures by cohort. Active cohort first, then by created_at.
  const cohortGroups = new Map<
    string,
    {
      key: string;
      title: string;
      isActive: boolean;
      createdAt: string;
      lectures: typeof lectures;
    }
  >();
  for (const l of lectures || []) {
    const cohort = (l as { cohort?: { id: string; name: string; is_active: boolean; created_at: string } | null }).cohort || null;
    const key = cohort?.id || l.cohort_id || "__unassigned__";
    if (!cohortGroups.has(key)) {
      cohortGroups.set(key, {
        key,
        title: cohort?.name || "ללא מחזור",
        isActive: !!cohort?.is_active,
        createdAt: cohort?.created_at || "",
        lectures: [],
      });
    }
    cohortGroups.get(key)!.lectures!.push(l);
  }
  const sortedGroups = Array.from(cohortGroups.values()).sort((a, b) => {
    if (a.isActive && !b.isActive) return -1;
    if (!a.isActive && b.isActive) return 1;
    return (a.createdAt || "").localeCompare(b.createdAt || "");
  });
  const showCohortHeaders = sortedGroups.length > 1;

  const linkClass =
    "inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:underline";
  const summaryClass =
    "inline-flex cursor-pointer list-none items-center gap-1.5 text-sm text-muted-foreground transition-colors select-none hover:text-foreground [&::-webkit-details-marker]:hidden";

  return (
    <Page>
      <PageHeader
        title="סילבוס"
        description="כל הרצאות התוכנית, הקלטות, מצגות וחומרים נוספים"
      />

      {!lectures || lectures.length === 0 ? (
        <EmptyState
          icon={Mic2}
          title="אין הרצאות כרגע"
          description="כשיתפרסם לוח ההרצאות של המחזור, הוא יופיע כאן."
        />
      ) : (
        sortedGroups.map((group) => (
          <Section
            key={group.key}
            title={
              showCohortHeaders ? (
                <span className="inline-flex items-center gap-2">
                  {group.title}
                  {group.isActive && <Badge variant="success">פעיל</Badge>}
                </span>
              ) : undefined
            }
            description={
              showCohortHeaders ? `${group.lectures!.length} הרצאות` : undefined
            }
          >
            <Rows>
              {group.lectures!.map((lecture) => {
                const isPast = lecture.scheduled_date <= today;
                const hasSubmitted = submittedLectureIds.has(lecture.id);

                return (
                  <div key={lecture.id} className="flex items-start gap-4 py-5">
                    <span
                      className={cn(
                        "tabular flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                        isPast
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-muted-foreground"
                      )}
                    >
                      {lecture.lecture_number || "#"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">
                            {lecture.title}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                            <span>{formatDate(lecture.scheduled_date)}</span>
                            {lecture.lecturer && (
                              <>
                                <span aria-hidden>·</span>
                                <span>{lecture.lecturer}</span>
                              </>
                            )}
                            {lecture.location && (
                              <>
                                <span aria-hidden>·</span>
                                <span className="inline-flex items-center gap-1">
                                  {lecture.location === "זום" ? (
                                    <Video className="size-3.5" />
                                  ) : (
                                    <MapPin className="size-3.5" />
                                  )}
                                  {lecture.location}
                                </span>
                              </>
                            )}
                          </p>
                        </div>
                        <div className="shrink-0">
                          {isCandidate && hasSubmitted ? (
                            <Badge variant="success">
                              <CheckCircle2 /> הושלם
                            </Badge>
                          ) : isCandidate && isPast ? (
                            <Link
                              href={`/lectures/${lecture.id}/feedback`}
                              className={buttonVariants({ size: "sm" })}
                            >
                              מילוי משוב
                            </Link>
                          ) : !isPast ? (
                            <Badge variant="secondary">בקרוב</Badge>
                          ) : null}
                        </div>
                      </div>

                      {lecture.description && (
                        <p className="mt-2 max-w-prose text-sm whitespace-pre-line text-muted-foreground">
                          {lecture.description}
                        </p>
                      )}

                      {isPast && (lecture.recording_url || lecture.presentation_url) && (
                        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                          {lecture.recording_url && (
                            <a
                              href={lecture.recording_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={linkClass}
                            >
                              <Video className="size-4" /> הקלטה
                              <ExternalLink className="size-3" />
                            </a>
                          )}
                          {lecture.presentation_url && (
                            <a
                              href={lecture.presentation_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={linkClass}
                            >
                              <FileText className="size-4" /> מצגת
                              <ExternalLink className="size-3" />
                            </a>
                          )}
                        </div>
                      )}

                      <div className="mt-3 space-y-2">
                        <details className="group/res">
                          <summary className={summaryClass}>
                            <Paperclip className="size-3.5" />
                            חומרים נוספים
                            <ChevronDown className="size-3.5 transition-transform group-open/res:rotate-180" />
                          </summary>
                          <div className="mt-3 mb-2">
                            <LectureResourcesSection lectureId={lecture.id} />
                          </div>
                        </details>
                        <details className="group/notes">
                          <summary className={summaryClass}>
                            <PencilLine className="size-3.5" />
                            ההערות שלי
                            <ChevronDown className="size-3.5 transition-transform group-open/notes:rotate-180" />
                          </summary>
                          <div className="mt-3">
                            <LectureNotes lectureId={lecture.id} />
                          </div>
                        </details>
                      </div>
                    </div>
                  </div>
                );
              })}
            </Rows>
          </Section>
        ))
      )}
    </Page>
  );
}
