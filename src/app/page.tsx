import { createAdminClient, createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Page, Section, Rows, Row, EmptyState } from "@/components/ui/page";
import { HorizonBand, type HorizonLecture } from "@/components/horizon-band";
import {
  CheckCircle2,
  Clock,
  MessageSquare,
  Mic2,
  CalendarDays,
  ArrowLeft,
  MapPin,
  Video,
  Users,
  Phone,
  Mail,
  FileText,
  ExternalLink,
  Sparkles,
  ListTodo,
  BookOpen,
  Briefcase,
  ClipboardCheck,
} from "lucide-react";
import {
  AnimatedContainer,
  AnimatedItem,
} from "@/components/dashboard-shell";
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

  return (
    <main className="max-w-4xl mx-auto p-4 md:p-8">
      <AnimatedContainer>
        <AnimatedItem>
          <div className="mb-2">
            <h1 className="text-2xl font-bold text-ink">
              שלום{fullName ? `, ${fullName}` : ""}
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              ברוכים הבאים לפורטל OfekTech
            </p>
          </div>
        </AnimatedItem>

        <AnimatedItem>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-ink">
                <Mic2 className="size-5" />
                הרצאות
              </CardTitle>
              <CardDescription>לוח הרצאות התוכנית</CardDescription>
            </CardHeader>
            <CardContent>
              {lectureGroups.length === 0 ? (
                <p className="text-gray-400 text-sm py-4 text-center">
                  אין הרצאות כרגע
                </p>
              ) : (
                <div className="space-y-6">
                  {lectureGroups.map((group) => (
                    <div key={group.key} className="space-y-3">
                      <div className="flex items-center gap-2 border-b border-gray-100 pb-2">
                        <span className="text-sm font-semibold text-ink">
                          {group.title}
                        </span>
                        {group.isActive && (
                          <Badge className="bg-brand/10 text-brand-ink border-0 text-[10px]">
                            פעיל
                          </Badge>
                        )}
                        <span className="text-xs text-gray-400">
                          {group.lectures.length} הרצאות
                        </span>
                      </div>
                      {group.lectures.map((lecture) => {
                        const isPast = lecture.scheduled_date <= today;
                        return (
                          <div
                            key={lecture.id}
                            className={`flex items-start gap-4 rounded-lg p-3 transition-colors ${
                              !isPast
                                ? "bg-gray-50/50"
                                : "bg-white hover:bg-gray-50/50"
                            }`}
                          >
                            <div
                              className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                                isPast
                                  ? "bg-ink text-white"
                                  : "bg-gray-200 text-gray-500"
                              }`}
                            >
                              {lecture.lecture_number || "#"}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-ink">
                                {lecture.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <span className="text-xs text-gray-500">
                                  {formatDate(lecture.scheduled_date)}
                                </span>
                                {lecture.lecturer && (
                                  <span className="text-xs text-gray-400">
                                    {lecture.lecturer}
                                  </span>
                                )}
                                {lecture.location && (
                                  <Badge variant="secondary" className="text-[10px] gap-1">
                                    {lecture.location === "זום" ? <Video className="size-3" /> : <MapPin className="size-3" />}
                                    {lecture.location}
                                  </Badge>
                                )}
                                {isPast && lecture.recording_url && (
                                  <a href={lecture.recording_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-brand-ink hover:underline">
                                    <Video className="size-3" /> הקלטה <ExternalLink className="size-2.5" />
                                  </a>
                                )}
                                {isPast && lecture.presentation_url && (
                                  <a href={lecture.presentation_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-brand-ink hover:underline">
                                    <FileText className="size-3" /> מצגת <ExternalLink className="size-2.5" />
                                  </a>
                                )}
                              </div>
                            </div>
                            <div className="shrink-0">
                              {!isPast && (
                                <Badge variant="secondary" className="text-gray-400">
                                  <Clock className="size-3 ml-1" /> בקרוב
                                </Badge>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </AnimatedItem>

        <AnimatedItem>
          <TeamContactCard />
        </AnimatedItem>
      </AnimatedContainer>
    </main>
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
    endingCheckinPending,
    venture,
    ventureMembers,
    candidateTaskRows,
    mentor,
    lectures,
    demoDay,
  ] = await Promise.all([
    // Ending (summary) questionnaire: pending while the cohort has it open
    // (toggled from /admin/cohorts) and the candidate hasn't filled it.
    (async () => {
      if (!cohortId) return false;
      const [{ data: cohort }, { data: endingCheckin }] = await Promise.all([
        supabase
          .from("cohorts")
          .select("ending_checkin_open")
          .eq("id", cohortId)
          .maybeSingle(),
        supabase
          .from("checkins")
          .select("id")
          .eq("candidate_id", userId)
          .eq("type", "ending")
          .limit(1)
          .maybeSingle(),
      ]);
      return !!cohort?.ending_checkin_open && !endingCheckin;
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
    <main className="max-w-5xl mx-auto p-4 md:p-8">
      <AnimatedContainer>
        {/* Greeting */}
        <AnimatedItem>
          <div className="mb-2">
            <h1 className="text-2xl font-bold text-ink">
              שלום{fullName ? `, ${fullName}` : ""}
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              ברוכים הבאים לפורטל המנטורים של OfekTech
            </p>
          </div>
        </AnimatedItem>

        {/* Quick-action buttons */}
        <AnimatedItem>
          <MentorDashboardActions
            ventures={ventureStats.map((v) => ({ id: v.id, name: v.name }))}
          />
        </AnimatedItem>

        {/* Stats row */}
        <AnimatedItem>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <VentureKpiCard ventures={ventureStats.map(v => ({ id: v.id, name: v.name }))} />

            <Card>
              <CardContent className="flex items-center gap-4 pt-0">
                <div className="flex size-10 items-center justify-center rounded-lg bg-brand/10">
                  <CalendarDays className="size-5 text-brand-ink" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-ink">
                    {totalSessions || 0}
                  </p>
                  <p className="text-xs text-gray-500">סה״כ פגישות</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center gap-4 pt-0">
                <div className="flex size-10 items-center justify-center rounded-lg bg-brand/10">
                  <MessageSquare className="size-5 text-brand-ink" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-ink">
                    {totalFeedback || 0}
                  </p>
                  <p className="text-xs text-gray-500">משובים שניתנו</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </AnimatedItem>

        {/* Venture cards */}
        {ventureStats.length > 0 ? (
          <AnimatedItem>
            {/* Quick-jump chip nav (only when 2+ ventures) */}
            {ventureStats.length > 1 && (
              <div className="sticky top-2 z-10 mb-4">
                <div className="flex flex-wrap gap-2 rounded-full bg-white/85 backdrop-blur-sm ring-1 ring-gray-200 px-2 py-2 shadow-sm">
                  {ventureStats.map((v) => (
                    <a
                      key={v.id}
                      href={`#venture-${v.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-3 py-1.5 text-xs font-medium text-ink hover:bg-brand/15 hover:text-brand-ink transition-colors"
                    >
                      <Briefcase className="size-3" />
                      <span className="truncate max-w-[140px]">{v.name}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 gap-4">
              {ventureStats.map((venture) => {
                const guidePercent = guideTotal
                  ? Math.round((venture.filledChapters / guideTotal) * 100)
                  : 0;
                const totalTasks = venture.openTasks + venture.completedTasks;
                const donePercent = totalTasks
                  ? (venture.completedTasks / totalTasks) * 100
                  : 0;
                const openPercent = totalTasks ? 100 - donePercent : 0;

                return (
                  <Card
                    key={venture.id}
                    id={`venture-${venture.id}`}
                    className="scroll-mt-24"
                  >
                    <CardContent className="pt-0 space-y-4">
                      {/* Venture header + entrepreneur contacts */}
                      <div className="rounded-xl bg-gradient-to-br from-ink/10 via-white to-brand/10 ring-1 ring-ink/10 p-4 space-y-4">
                        {/* Venture name */}
                        <div className="flex items-center gap-3">
                          <div className="flex size-12 items-center justify-center rounded-full bg-ink/15 shrink-0">
                            <Briefcase className="size-6 text-ink" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-medium text-gray-500 tracking-wide">
                              מיזם
                            </p>
                            <p className="text-xl font-bold text-ink leading-tight">
                              {venture.name}
                            </p>
                          </div>
                        </div>

                        {/* Entrepreneurs */}
                        {venture.members.length > 0 ? (
                          <div className="border-t border-ink/10 pt-3 space-y-3">
                            <p className="text-[11px] font-medium text-gray-500 tracking-wide">
                              יזמים במיזם
                            </p>
                            {venture.members.map((m) => (
                              <div key={m.id} className="flex items-start gap-3">
                                {m.avatar_url ? (
                                  <img
                                    src={m.avatar_url}
                                    alt={m.full_name || ""}
                                    className="size-10 rounded-full object-cover shrink-0"
                                  />
                                ) : (
                                  <div className="flex size-10 items-center justify-center rounded-full bg-brand/20 shrink-0">
                                    <span className="text-sm font-bold text-brand-ink">
                                      {(m.full_name || m.email || "?").charAt(0)}
                                    </span>
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-ink leading-tight">
                                    {m.full_name || m.email}
                                  </p>
                                  {m.venture_role && (
                                    <p className="text-xs text-gray-500 mt-0.5">
                                      {m.venture_role}
                                    </p>
                                  )}
                                  <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5">
                                    {m.phone && (
                                      <a
                                        href={`tel:${m.phone.replace(/-/g, "")}`}
                                        className="inline-flex items-center gap-1.5 text-xs text-brand-ink hover:underline"
                                        dir="ltr"
                                      >
                                        <Phone className="size-3" />
                                        {m.phone}
                                      </a>
                                    )}
                                    {m.email && (
                                      <a
                                        href={`mailto:${m.email}`}
                                        className="inline-flex items-center gap-1.5 text-xs text-brand-ink hover:underline break-all"
                                        dir="ltr"
                                      >
                                        <Mail className="size-3 shrink-0" />
                                        {m.email}
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-gray-400 border-t border-ink/10 pt-3">
                            אין יזמים משובצים
                          </p>
                        )}
                      </div>

                      {/* Tasks */}
                      <div>
                        <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                          <div className="flex items-center gap-2">
                            <ListTodo className="size-4 text-gray-400" />
                            <span className="text-gray-600">
                              {venture.completedTasks}/{totalTasks} משימות
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs">
                            <span className="inline-flex items-center gap-1 text-gray-500">
                              <span className="size-2 rounded-full bg-brand" />
                              {venture.completedTasks} הושלמו
                            </span>
                            <span className="inline-flex items-center gap-1 text-gray-500">
                              <span className="size-2 rounded-full bg-amber-400" />
                              {venture.openTasks} פתוחות
                            </span>
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden flex">
                          <div
                            className="h-full bg-brand transition-all duration-500"
                            style={{ width: `${donePercent}%` }}
                          />
                          <div
                            className="h-full bg-amber-400 transition-all duration-500"
                            style={{ width: `${openPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Tasks-by-category pie */}
                      <TaskCategoryPie tasks={venture.taskRows} />


                      {/* Guide progress */}
                      <div>
                        <div className="flex items-center gap-2 text-sm mb-1.5">
                          <BookOpen className="size-4 text-gray-400" />
                          <span className="text-gray-600">
                            {venture.filledChapters}/{guideTotal} פרקים
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-brand transition-all duration-500"
                            style={{ width: `${guidePercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Last session */}
                      <div className="flex items-center gap-2 text-sm">
                        <CalendarDays className="size-4 text-gray-400" />
                        <span className="text-gray-600">
                          {venture.lastSessionDate
                            ? `פגישה אחרונה: ${formatDate(venture.lastSessionDate)}`
                            : "אין פגישות"}
                        </span>
                      </div>

                      {/* Recent activity */}
                      <div className="rounded-lg bg-gray-50/60 p-3">
                        <p className="text-xs font-medium text-gray-500 mb-2">
                          פעילות אחרונה
                        </p>
                        <VentureActivityFeed items={venture.activity} audience="mentor" />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </AnimatedItem>
        ) : (
          <AnimatedItem>
            <Card>
              <CardContent className="py-12 text-center">
                <Briefcase className="size-12 mx-auto text-gray-300 mb-3" />
                <p className="text-gray-400 text-sm">אין מיזמים משובצים</p>
              </CardContent>
            </Card>
          </AnimatedItem>
        )}

        {/* Contact */}
        <AnimatedItem>
          <TeamContactCard />
        </AnimatedItem>
      </AnimatedContainer>
    </main>
  );
}

function TeamContactCard() {
  const contacts = [
    { name: "טל גורביץ׳", phone: "050-442-5322" },
    { name: "אתי אילן", phone: "050-735-4911" },
    { name: "רותם שרון", phone: "050-405-1122" },
    { name: "יעל לובן", phone: "050-267-0758" },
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
