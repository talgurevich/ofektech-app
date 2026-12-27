import { createAdminClient, createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  Page,
  Section,
  Rows,
  Row,
  Stat,
  StatStrip,
  EmptyState,
} from "@/components/ui/page";
import { HorizonBand, type HorizonLecture } from "@/components/horizon-band";
import {
  Mic2,
  ArrowLeft,
  MapPin,
  Video,
  Phone,
  Mail,
  FileText,
  ExternalLink,
  Briefcase,
  ClipboardCheck,
} from "lucide-react";
import { VentureKpiCard } from "@/components/venture-kpi-card";
import { DashboardActions } from "@/components/dashboard-actions";
import { MentorDashboardActions } from "@/components/mentor-dashboard-actions";
import { VentureActivityFeed } from "@/components/venture-activity-feed";
import { VentureNamePrompt } from "@/components/venture-name-prompt";
import { VentureNameEditable } from "@/components/venture-name-editable";
import { TaskCategoryPie } from "@/components/task-category-pie";
import { DemoDayScoreCard } from "@/components/demo-day-score-card";
import { isJudgeableVenture } from "@/lib/demo-day-ventures";
import {
  rankVentures,
  summarizeVenture,
  type ScoreRow,
  type VentureSummary,
} from "@/lib/demo-day-scoring";
import type { VentureActivity } from "@/lib/types";

export default async function Dashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/not-registered");

  // Admin redirect
  if (profile.role === "admin") {
    redirect("/admin");
  }

  // Onboarding for new users
  if (!profile.onboarding_completed) {
    redirect("/onboarding");
  }

  if (profile.role === "visitor") {
    return (
      <VisitorDashboard userId={user.id} fullName={profile.full_name} />
    );
  }

  if (profile.role === "candidate") {
    return (
      <CandidateDashboard
        userId={user.id}
        fullName={profile.full_name}
        ventureId={profile.venture_id}
        cohortId={profile.cohort_id}
      />
    );
  }

  return <MentorDashboard userId={user.id} fullName={profile.full_name} />;
}

async function VisitorDashboard({
  userId,
  fullName,
}: {
  userId: string;
  fullName?: string;
}) {
  const supabase = await createClient();
  const today = new Date().toISOString().split("T")[0];

  const { data: lectures } = await supabase
    .from("lectures")
    .select("*, cohort:cohorts(id, name, is_active, created_at)")
    .order("scheduled_date", { ascending: true });

  const lectureGroups = groupLecturesByCohort(lectures || []);

  // The horizon is drawn for the programme that is running now.
  const horizonLectures: HorizonLecture[] = (
    lectureGroups.find((g) => g.isActive)?.lectures ?? []
  ).map((l) => ({
    id: l.id,
    title: l.title,
    scheduled_date: l.scheduled_date,
    lecture_number: l.lecture_number,
  }));

  const lectureLinkClass =
    "inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:underline";

  return (
    <Page width="wide">
      <HorizonBand
        greeting={`שלום${fullName ? `, ${fullName}` : ""}`}
        subline="ברוכים הבאים לפורטל OfekTech"
        lectures={horizonLectures}
      />

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {lectureGroups.length === 0 ? (
            <Section title="הרצאות" description="לוח הרצאות התוכנית">
              <EmptyState
                icon={Mic2}
                title="אין הרצאות כרגע"
                description="כשיתפרסם לוח ההרצאות של התוכנית, הוא יופיע כאן."
              />
            </Section>
          ) : (
            lectureGroups.map((group) => (
              <Section
                key={group.key}
                title={
                  <span className="inline-flex items-center gap-2">
                    הרצאות: {group.title}
                    {group.isActive && <Badge variant="success">פעיל</Badge>}
                  </span>
                }
                description={`${group.lectures.length} הרצאות`}
              >
                <Rows>
                  {group.lectures.map((lecture) => {
                    const isPast = lecture.scheduled_date <= today;
                    return (
                      <Row key={lecture.id} className="items-start">
                        <span
                          className={`tabular flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                            isPast
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {lecture.lecture_number || "#"}
                        </span>
                        <div className="min-w-0 flex-1">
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
                          {isPast &&
                            (lecture.recording_url || lecture.presentation_url) && (
                              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                                {lecture.recording_url && (
                                  <a
                                    href={lecture.recording_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={lectureLinkClass}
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
                                    className={lectureLinkClass}
                                  >
                                    <FileText className="size-4" /> מצגת
                                    <ExternalLink className="size-3" />
                                  </a>
                                )}
                              </div>
                            )}
                        </div>
                        {!isPast && (
                          <Badge variant="secondary" className="shrink-0">
                            בקרוב
                          </Badge>
                        )}
                      </Row>
                    );
                  })}
                </Rows>
              </Section>
            ))
          )}
        </div>

        <aside className="min-w-0">
          <TeamContactCard />
        </aside>
      </div>
    </Page>
  );
}

type LectureWithCohort = {
  id: string;
  lecture_number: number | null;
  title: string;
  scheduled_date: string;
  lecturer: string | null;
  location: string | null;
  recording_url: string | null;
  presentation_url: string | null;
  cohort_id: string | null;
  cohort?:
    | {
        id: string;
        name: string;
        is_active: boolean;
        created_at: string;
      }
    | null;
};

type LectureGroup = {
  key: string;
  title: string;
  isActive: boolean;
  createdAt: string;
  lectures: LectureWithCohort[];
};

function groupLecturesByCohort(lectures: LectureWithCohort[]): LectureGroup[] {
  const groups = new Map<string, LectureGroup>();
  for (const l of lectures) {
    const cohort = l.cohort || null;
    const key = cohort?.id || l.cohort_id || "__unassigned__";
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        title: cohort?.name || "ללא מחזור",
        isActive: !!cohort?.is_active,
        createdAt: cohort?.created_at || "",
        lectures: [],
      });
    }
    groups.get(key)!.lectures.push(l);
  }
  return Array.from(groups.values()).sort((a, b) => {
    if (a.isActive && !b.isActive) return -1;
    if (!a.isActive && b.isActive) return 1;
    return (a.createdAt || "").localeCompare(b.createdAt || "");
  });
}

async function CandidateDashboard({
  userId,
  fullName,
  ventureId,
  cohortId,
}: {
  userId: string;
  fullName?: string;
  ventureId?: string | null;
  cohortId?: string | null;
}) {
  const supabase = await createClient();

  // Everything below is independent, so it is fetched in one round trip
  // instead of one query after another.
  const [
    { endingCheckinPending, openingCheckinPending },
    venture,
    ventureMembers,
    candidateTaskRows,
    mentor,
    lectures,
    demoDay,
  ] = await Promise.all([
    // Questionnaires the candidate still owes.
    // Opening: pending until it is filled. If the lookup fails we stay quiet
    // rather than nag someone who already filled it.
    // Ending (summary): pending while the cohort has it open (toggled from
    // /admin/cohorts) and the candidate hasn't filled it.
    (async () => {
      const [{ data: cohort }, { data: checkins, error: checkinsError }] =
        await Promise.all([
          cohortId
            ? supabase
                .from("cohorts")
                .select("ending_checkin_open")
                .eq("id", cohortId)
                .maybeSingle()
            : Promise.resolve({ data: null }),
          supabase
            .from("checkins")
            .select("type")
            .eq("candidate_id", userId)
            .in("type", ["opening", "ending"]),
        ]);
      const filled = new Set((checkins ?? []).map((c) => c.type));
      return {
        openingCheckinPending: !checkinsError && !filled.has("opening"),
        endingCheckinPending:
          !!cohort?.ending_checkin_open &&
          !checkinsError &&
          !filled.has("ending"),
      };
    })(),

    (async () => {
      if (!ventureId) return null;
      const { data } = await supabase
        .from("ventures")
        .select("name, name_confirmed")
        .eq("id", ventureId)
        .single();
      return data;
    })(),

    (async (): Promise<{ id: string; full_name: string }[]> => {
      if (!ventureId) return [];
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("venture_id", ventureId)
        .neq("id", userId)
        .order("full_name");
      return data || [];
    })(),

    // This venture's tasks, for the category breakdown
    (async (): Promise<{ data: Record<string, unknown> }[]> => {
      if (!ventureId) return [];
      const { data: rows } = await supabase
        .from("workbook_entries")
        .select("data")
        .eq("venture_id", ventureId)
        .eq("sheet_key", "tasks");
      return (rows || []).map((r) => ({
        data: (r.data || {}) as Record<string, unknown>,
      }));
    })(),

    // Assigned mentor (via venture)
    (async () => {
      if (!ventureId) return null;
      const { data: mentorAssignment } = await supabase
        .from("mentor_assignments")
        .select("mentor_id")
        .eq("venture_id", ventureId)
        .limit(1)
        .maybeSingle();
      if (!mentorAssignment?.mentor_id) return null;
      const { data: mentorProfile } = await supabase
        .from("profiles")
        .select("full_name, avatar_url, phone, email, expertise")
        .eq("id", mentorAssignment.mentor_id)
        .single();
      return mentorProfile;
    })(),

    // The cohort's lectures, drawn as the horizon at the top of the screen
    (async (): Promise<HorizonLecture[]> => {
      if (!cohortId) return [];
      const { data } = await supabase
        .from("lectures")
        .select("id, title, scheduled_date, lecture_number")
        .eq("cohort_id", cohortId)
        .order("scheduled_date", { ascending: true });
      return data || [];
    })(),

    // Demo Day judges' score. demo_day_scores has RLS on and no policies, so it
    // is read with the service role and reduced here to this venture's averages;
    // per-judge rows never leave the server. Rank is over the same set the admin
    // leaderboard ranks: judgeable ventures of the venture's cohort, raw average.
    (async (): Promise<{
      summary: VentureSummary;
      rank: { rank: number; of: number } | null;
    } | null> => {
      if (!ventureId || !cohortId) return null;
      const admin = createAdminClient();
      const { data: cohortVentures } = await admin
        .from("ventures")
        .select("id, name")
        .eq("cohort_id", cohortId);
      const judgeableIds = new Set(
        (cohortVentures ?? [])
          .filter((v) => isJudgeableVenture(v.name))
          .map((v) => v.id)
      );
      if (judgeableIds.size === 0) return null;
      const { data: scoreRows } = await admin
        .from("demo_day_scores")
        .select("*")
        .in("venture_id", [...judgeableIds]);
      const rows = (scoreRows ?? []) as ScoreRow[];
      const own = rows.filter((r) => r.venture_id === ventureId);
      if (own.length === 0) return null;
      return {
        summary: summarizeVenture(ventureId, own),
        rank: rankVentures(rows).get(ventureId) ?? null,
      };
    })(),
  ]);

  const ventureName = venture?.name || null;
  const ventureNameConfirmed = venture?.name_confirmed ?? true;

  return (
    <Page width="wide">
      {ventureId && !ventureNameConfirmed ? (
        <VentureNamePrompt currentName={ventureName ?? ""} />
      ) : null}

      <HorizonBand
        greeting={`שלום${fullName ? `, ${fullName}` : ""}`}
        subline="ברוכים הבאים לפורטל OfekTech"
        lectures={lectures}
      />

      {openingCheckinPending && (
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-brand/12 px-5 py-4">
          <ClipboardCheck className="size-6 shrink-0 text-brand-ink" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">
              שאלון הפתיחה מחכה לכם
            </p>
            <p className="text-sm text-muted-foreground">
              ספרו לנו על המיזם, הציפיות והיעדים שלכם.
            </p>
          </div>
          <Link href="/checkin/opening" className={buttonVariants()}>
            למלא את השאלון
          </Link>
        </div>
      )}

      {endingCheckinPending && (
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-brand/12 px-5 py-4">
          <ClipboardCheck className="size-6 shrink-0 text-brand-ink" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">
              שאלון סיכום התוכנית מחכה לכם
            </p>
            <p className="text-sm text-muted-foreground">
              4 שאלות קצרות על המוצר, הלקוחות, הפיילוט והצעת הערך. לוקח כדקה.
            </p>
          </div>
          <Link href="/checkin/ending" className={buttonVariants()}>
            למלא את השאלון
          </Link>
        </div>
      )}

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Section title="המיזם שלך">
            {ventureId && ventureName ? (
              <div className="border-y border-line py-5">
                <VentureNameEditable currentName={ventureName} />
                {ventureMembers.length > 0 && (
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    עם {ventureMembers.map((m) => m.full_name).join(", ")}
                  </p>
                )}
              </div>
            ) : (
              <EmptyState
                icon={Briefcase}
                title="עדיין לא שויכת למיזם"
                description="כדי להצטרף למיזם, פנו לצוות OfekTech. הפרטים בצד העמוד."
              />
            )}
          </Section>

          {demoDay && (
            <Section>
              <DemoDayScoreCard summary={demoDay.summary} rank={demoDay.rank} />
            </Section>
          )}

          <Section
            title="הוספה מהירה"
            description="סיכום פגישה או שורה חדשה באחד מגיליונות טבלת העבודה"
          >
            <DashboardActions />
          </Section>

          {ventureId && (
            <Section>
              <TaskCategoryPie tasks={candidateTaskRows} />
            </Section>
          )}
        </div>

        <aside className="min-w-0">
          {mentor?.full_name && (
            <Section title="המנטור/ית שלך">
              <div className="rounded-2xl bg-well p-5">
                <div className="flex items-center gap-4">
                  {mentor.avatar_url ? (
                    <img
                      src={mentor.avatar_url}
                      alt=""
                      className="size-14 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-ink text-xl font-semibold text-white">
                      {mentor.full_name.charAt(0)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-lg leading-tight font-semibold text-foreground">
                      {mentor.full_name}
                    </p>
                    {mentor.expertise && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {mentor.expertise}
                      </p>
                    )}
                  </div>
                </div>
                {(mentor.phone || mentor.email) && (
                  <div className="mt-4 flex flex-col items-start gap-2 border-t border-line pt-4">
                    {mentor.phone && (
                      <a
                        href={`tel:${mentor.phone.replace(/-/g, "")}`}
                        className="inline-flex items-center gap-2 text-sm font-medium text-brand-ink hover:underline"
                        dir="ltr"
                      >
                        <Phone className="size-4" />
                        {mentor.phone}
                      </a>
                    )}
                    {mentor.email && (
                      <a
                        href={`mailto:${mentor.email}`}
                        className="inline-flex items-center gap-2 text-sm font-medium break-all text-brand-ink hover:underline"
                        dir="ltr"
                      >
                        <Mail className="size-4 shrink-0" />
                        {mentor.email}
                      </a>
                    )}
                  </div>
                )}
              </div>
            </Section>
          )}

          <TeamContactCard />
        </aside>
      </div>
    </Page>
  );
}

async function MentorDashboard({
  userId,
  fullName,
}: {
  userId: string;
  fullName?: string;
}) {
  const supabase = await createClient();

  // Get assigned ventures
  const { data: assignments } = await supabase
    .from("mentor_assignments")
    .select("*, venture:ventures(id, name, description)")
    .eq("mentor_id", userId);

  // Filter out assignments with null ventures (from migration)
  const validAssignments = (assignments || []).filter(
    (a) => a.venture && (a.venture as { id: string }).id
  );
  const ventureIds = validAssignments.map((a) => (a.venture as { id: string }).id);

  // Get total sessions count
  const { count: totalSessions } = await supabase
    .from("mentor_sessions")
    .select("*", { count: "exact", head: true })
    .eq("mentor_id", userId);

  // Get total feedback given count
  const { count: totalFeedback } = await supabase
    .from("session_feedback")
    .select("*", { count: "exact", head: true })
    .eq("submitted_by", userId);

  // For each venture, get stats
  const ventureStats = await Promise.all(
    validAssignments.map(async (assignment) => {
      const venture = assignment.venture as {
        id: string;
        name: string;
        description: string | null;
      };

      // Get members
      const { data: members } = await supabase
        .from("profiles")
        .select("id, full_name, email, avatar_url, venture_role, phone")
        .eq("venture_id", venture.id);

      // Get venture tasks (from workbook) + chapter + session stats + activity
      const [
        { count: totalTasks },
        { count: completedTasks },
        { count: filledChapters },
        { data: latestSession },
        { data: activityRows },
        { data: taskRows },
      ] = await Promise.all([
        supabase
          .from("workbook_entries")
          .select("*", { count: "exact", head: true })
          .eq("venture_id", venture.id)
          .eq("sheet_key", "tasks"),
        supabase
          .from("workbook_entries")
          .select("*", { count: "exact", head: true })
          .eq("venture_id", venture.id)
          .eq("sheet_key", "tasks")
          .eq("data->>done", "true"),
        supabase
          .from("venture_chapter_entries")
          .select("*", { count: "exact", head: true })
          .eq("venture_id", venture.id)
          .neq("content", ""),
        supabase
          .from("mentor_sessions")
          .select("session_date")
          .eq("venture_id", venture.id)
          .eq("mentor_id", userId)
          .order("session_date", { ascending: false })
          .limit(1),
        supabase
          .from("venture_activity")
          .select("*, actor:actor_id(id, full_name, avatar_url)")
          .eq("venture_id", venture.id)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("workbook_entries")
          .select("data")
          .eq("venture_id", venture.id)
          .eq("sheet_key", "tasks"),
      ]);
      const openTasks = (totalTasks || 0) - (completedTasks || 0);
      const taskRowsForPie = (taskRows || []).map((r) => ({
        data: (r.data || {}) as Record<string, unknown>,
      }));

      return {
        id: venture.id,
        name: venture.name,
        description: venture.description,
        members: members || [],
        openTasks: openTasks || 0,
        completedTasks: completedTasks || 0,
        filledChapters: filledChapters || 0,
        lastSessionDate: latestSession?.[0]?.session_date || null,
        activity: (activityRows as VentureActivity[]) || [],
        taskRows: taskRowsForPie,
      };
    })
  );

  // Get total guide chapters
  const { count: totalChapters } = await supabase
    .from("guide_chapters")
    .select("*", { count: "exact", head: true });

  const guideTotal = totalChapters || 13;

  return (
    <Page width="wide">
      <HorizonBand
        greeting={`שלום${fullName ? `, ${fullName}` : ""}`}
        subline="ברוכים הבאים לפורטל המנטורים של OfekTech"
      />

      <StatStrip className="mt-10">
        <VentureKpiCard
          ventures={ventureStats.map((v) => ({ id: v.id, name: v.name }))}
        />
        <Stat label="סה״כ פגישות" value={totalSessions || 0} />
        <Stat label="משובים שניתנו" value={totalFeedback || 0} />
      </StatStrip>

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Section title="פעולות מהירות">
            <MentorDashboardActions
              ventures={ventureStats.map((v) => ({ id: v.id, name: v.name }))}
            />
          </Section>

          {ventureStats.length === 0 && (
            <Section title="המיזמים שלי">
              <EmptyState
                icon={Briefcase}
                title="אין מיזמים משובצים"
                description="כשהצוות ישבץ אותך למיזם, הוא יופיע כאן. לשאלות אפשר לפנות לצוות OfekTech."
              />
            </Section>
          )}

          {/* Quick-jump links (only when 2+ ventures) */}
          {ventureStats.length > 1 && (
            <nav
              aria-label="המיזמים שלי"
              className="mt-12 flex flex-wrap items-center gap-2"
            >
              <span className="text-sm text-muted-foreground">מעבר למיזם:</span>
              {ventureStats.map((v) => (
                <a
                  key={v.id}
                  href={`#venture-${v.id}`}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  <span className="max-w-[160px] truncate">{v.name}</span>
                </a>
              ))}
            </nav>
          )}

          {ventureStats.map((venture) => {
            const guidePercent = guideTotal
              ? Math.round((venture.filledChapters / guideTotal) * 100)
              : 0;
            const totalTasks = venture.openTasks + venture.completedTasks;
            const donePercent = totalTasks
              ? (venture.completedTasks / totalTasks) * 100
              : 0;

            return (
              <Section
                key={venture.id}
                id={`venture-${venture.id}`}
                className="scroll-mt-24"
              >
                {/* Venture heading: larger than a plain section title, it opens a block of sub-sections. */}
                <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-line pb-4">
                  <div className="min-w-0">
                    <p className="text-sm text-muted-foreground">מיזם</p>
                    <h2 className="text-2xl leading-tight font-bold text-foreground">
                      {venture.name}
                    </h2>
                  </div>
                  <Link
                    href={`/ventures/${venture.id}`}
                    className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-brand-ink hover:underline"
                  >
                    פרטי המיזם
                    <ArrowLeft className="size-3.5" />
                  </Link>
                </div>

                <StatStrip>
                  <Stat
                    label="משימות שהושלמו"
                    value={
                      <>
                        {venture.completedTasks}
                        <span className="text-xl font-normal text-muted-foreground">
                          /{totalTasks}
                        </span>
                      </>
                    }
                    hint={`${venture.openTasks} פתוחות`}
                  />
                  <Stat
                    label="פרקים בחוברת"
                    value={
                      <>
                        {venture.filledChapters}
                        <span className="text-xl font-normal text-muted-foreground">
                          /{guideTotal}
                        </span>
                      </>
                    }
                    hint={`${guidePercent}% מולאו`}
                  />
                  <Stat
                    label="פגישה אחרונה"
                    value={
                      <span className="font-sans text-xl leading-9 font-semibold">
                        {venture.lastSessionDate
                          ? formatDate(venture.lastSessionDate)
                          : "אין פגישות"}
                      </span>
                    }
                  />
                </StatStrip>

                {/* Progress: tasks done and guide chapters filled */}
                <div className="mt-6 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10"
                    role="img"
                    aria-label={`${venture.completedTasks} מתוך ${totalTasks} משימות הושלמו`}
                  >
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${donePercent}%` }}
                    />
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full bg-ink/10"
                    role="img"
                    aria-label={`${venture.filledChapters} מתוך ${guideTotal} פרקים מולאו`}
                  >
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${guidePercent}%` }}
                    />
                  </div>
                </div>

                {/* Entrepreneurs */}
                <div className="mt-8">
                  <h3 className="mb-1 text-sm font-semibold text-foreground">
                    יזמים במיזם
                  </h3>
                  {venture.members.length > 0 ? (
                    <Rows>
                      {venture.members.map((m) => (
                        <Row key={m.id} className="items-start gap-3">
                          {m.avatar_url ? (
                            <img
                              src={m.avatar_url}
                              alt=""
                              className="size-10 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white">
                              {(m.full_name || m.email || "?").charAt(0)}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm leading-tight font-semibold text-foreground">
                              {m.full_name || m.email}
                            </p>
                            {m.venture_role && (
                              <p className="mt-0.5 text-sm text-muted-foreground">
                                {m.venture_role}
                              </p>
                            )}
                            <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
                              {m.phone && (
                                <a
                                  href={`tel:${m.phone.replace(/-/g, "")}`}
                                  className="tabular inline-flex items-center gap-1.5 text-sm text-brand-ink hover:underline"
                                  dir="ltr"
                                >
                                  <Phone className="size-3.5" />
                                  {m.phone}
                                </a>
                              )}
                              {m.email && (
                                <a
                                  href={`mailto:${m.email}`}
                                  className="inline-flex items-center gap-1.5 text-sm break-all text-brand-ink hover:underline"
                                  dir="ltr"
                                >
                                  <Mail className="size-3.5 shrink-0" />
                                  {m.email}
                                </a>
                              )}
                            </div>
                          </div>
                        </Row>
                      ))}
                    </Rows>
                  ) : (
                    <p className="border-y border-line py-3.5 text-sm text-muted-foreground">
                      אין יזמים משובצים
                    </p>
                  )}
                </div>

                {/* Tasks-by-category pie */}
                <div className="mt-8">
                  <TaskCategoryPie tasks={venture.taskRows} headingLevel="h3" />
                </div>

                {/* Recent activity */}
                <div className="mt-8">
                  <h3 className="mb-1 text-sm font-semibold text-foreground">
                    פעילות אחרונה
                  </h3>
                  <VentureActivityFeed items={venture.activity} audience="mentor" />
                </div>
              </Section>
            );
          })}
        </div>

        <aside className="min-w-0">
          <TeamContactCard />
        </aside>
      </div>
    </Page>
  );
}

function TeamContactCard() {
  const contacts = [
    { name: "טל גורביץ׳", phone: "050-442-5322" },
    { name: "אתי אילן", phone: "050-735-4911" },
    { name: "רותם שרון", phone: "050-405-1122" },
    { name: "עדן קדם", phone: "052-862-1824" },
  ];

  return (
    <Section title="צוות OfekTech" description="לכל שאלה, אפשר להתקשר או לכתוב">
      <Rows>
        {contacts.map((c) => (
          <Row key={c.phone} className="justify-between py-3">
            <span className="text-sm font-medium text-foreground">{c.name}</span>
            <a
              href={`tel:${c.phone.replace(/-/g, "")}`}
              className="tabular inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand-ink"
              dir="ltr"
            >
              <Phone className="size-3.5" />
              {c.phone}
            </a>
          </Row>
        ))}
      </Rows>
      <a
        href="mailto:ofektech.innovation@gmail.com"
        className="mt-4 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-brand-ink"
        dir="ltr"
      >
        <Mail className="size-4" />
        ofektech.innovation@gmail.com
      </a>
    </Section>
  );
}
