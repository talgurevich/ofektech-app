import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { PageHeader, Section, Rows, Row, EmptyState } from "@/components/ui/page";
import {
  UserCheck,
  Table2,
  BookOpen,
  Activity as ActivityIcon,
  MessageSquare,
  ChevronRight,
  ChevronLeft,
  CalendarDays,
} from "lucide-react";
import { VentureActivityFeed } from "@/components/venture-activity-feed";
import { AdminNotesCard } from "@/components/admin-notes-card";
import { formatDate } from "@/lib/utils";
import type {
  Profile,
  Venture,
  Cohort,
  VentureActivity,
  AdminVentureNote,
} from "@/lib/types";

const ACTIVITY_PAGE_SIZE = 30;

type MentorAssignmentRow = {
  mentor: Pick<Profile, "id" | "full_name" | "email" | "avatar_url"> | null;
};

export default async function AdminVentureDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id: ventureId } = await params;
  const { page: pageParam } = await searchParams;

  const pageNum = Math.max(1, Number.parseInt(pageParam || "1", 10) || 1);
  const from = (pageNum - 1) * ACTIVITY_PAGE_SIZE;
  const to = from + ACTIVITY_PAGE_SIZE - 1;

  const supabase = await createClient();

  const { data: venture } = await supabase
    .from("ventures")
    .select("*, cohort:cohorts(*)")
    .eq("id", ventureId)
    .maybeSingle();

  if (!venture) notFound();

  const ventureRow = venture as Venture & { cohort: Cohort | null };

  const [
    { data: members },
    { data: mentorRows },
    { data: workbookRows },
    { data: chapters },
    { data: chapterEntries },
    { data: sessionRows },
    { data: activityRows, count: activityCount },
    { data: noteRows },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url, venture_role")
      .eq("venture_id", ventureId)
      .order("full_name"),
    supabase
      .from("mentor_assignments")
      .select("mentor:mentor_id(id, full_name, email, avatar_url)")
      .eq("venture_id", ventureId),
    supabase
      .from("workbook_entries")
      .select("id, sheet_key, data")
      .eq("venture_id", ventureId),
    supabase.from("guide_chapters").select("id"),
    supabase
      .from("venture_chapter_entries")
      .select("chapter_id, content")
      .eq("venture_id", ventureId),
    supabase
      .from("mentor_sessions")
      .select(
        "id, session_date, meeting_summary, summary_submitted_at, mentor:profiles!mentor_sessions_mentor_id_fkey(id, full_name, avatar_url), summary_author:profiles!mentor_sessions_summary_submitted_by_fkey(id, full_name, avatar_url)"
      )
      .eq("venture_id", ventureId)
      .order("session_date", { ascending: false }),
    supabase
      .from("venture_activity")
      .select(
        "*, actor:actor_id(id, full_name, avatar_url), venture:venture_id(id, name)",
        { count: "exact" }
      )
      .eq("venture_id", ventureId)
      .order("created_at", { ascending: false })
      .range(from, to),
    supabase
      .from("admin_venture_notes")
      .select("*, author:author_id(id, full_name, avatar_url)")
      .eq("venture_id", ventureId)
      .order("resolved_at", { ascending: true, nullsFirst: true })
      .order("created_at", { ascending: false }),
  ]);

  type SessionRow = {
    id: string;
    session_date: string;
    meeting_summary: string | null;
    summary_submitted_at: string | null;
    mentor: Pick<Profile, "id" | "full_name" | "avatar_url"> | null;
    summary_author: Pick<Profile, "id" | "full_name" | "avatar_url"> | null;
  };

  const sessions = ((sessionRows || []) as unknown as SessionRow[]) || [];
  const sessionCount = sessions.length;

  const notes = ((noteRows || []) as AdminVentureNote[]) || [];

  const memberList = (members || []) as Array<
    Pick<Profile, "id" | "full_name" | "email" | "avatar_url" | "venture_role">
  >;

  const mentors = ((mentorRows || []) as unknown as MentorAssignmentRow[])
    .map((row) => row.mentor)
    .filter((m): m is NonNullable<MentorAssignmentRow["mentor"]> => !!m);

  const taskRows = (workbookRows || []).filter((r) => r.sheet_key === "tasks");
  const totalTasks = taskRows.length;
  const completedTasks = taskRows.filter((r) => {
    const d = (r.data || {}) as Record<string, unknown>;
    return d.done === true;
  }).length;

  const totalChapters = (chapters || []).length;
  const filledChapters = (chapterEntries || []).filter(
    (e) => (e.content || "").trim() !== ""
  ).length;

  const activity = ((activityRows || []) as VentureActivity[]) || [];
  const totalActivity = activityCount || 0;
  const totalPages = Math.max(1, Math.ceil(totalActivity / ACTIVITY_PAGE_SIZE));

  return (
    <>
      <PageHeader
        back={{ href: "/admin/ventures", label: "חזרה למיזמים" }}
        title={ventureRow.name}
        description={ventureRow.description || undefined}
        actions={
          ventureRow.cohort && (
            <Badge variant="success">{ventureRow.cohort.name}</Badge>
          )
        }
      />

      {/* People */}
      <div className="grid gap-x-16 gap-y-10 md:grid-cols-2">
        <Section title={<CountTitle label="חברי המיזם" count={memberList.length} />}>
          {memberList.length > 0 ? (
            <Rows>
              {memberList.map((m) => (
                <PersonRow
                  key={m.id}
                  name={m.full_name || m.email}
                  avatarUrl={m.avatar_url}
                  meta={m.venture_role}
                />
              ))}
            </Rows>
          ) : (
            <p className="border-y border-line py-4 text-sm text-muted-foreground">
              אין חברים משויכים למיזם
            </p>
          )}
        </Section>

        <Section
          className="mt-0"
          title={<CountTitle label="מנטורים" count={mentors.length} />}
        >
          {mentors.length > 0 ? (
            <Rows>
              {mentors.map((mentor) => (
                <PersonRow
                  key={mentor.id}
                  name={mentor.full_name || mentor.email}
                  avatarUrl={mentor.avatar_url}
                />
              ))}
            </Rows>
          ) : (
            <p className="border-y border-line py-4 text-sm text-muted-foreground">
              לא הוקצו מנטורים למיזם
            </p>
          )}
        </Section>
      </div>

      {/* Quick links */}
      <div className="mt-12 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <QuickLink
          href={`/workbook?venture=${ventureId}`}
          icon={Table2}
          title="טבלת עבודה"
          figure={`${completedTasks}/${totalTasks}`}
          caption="משימות הושלמו"
        />
        <QuickLink
          href={`/guide?venture=${ventureId}`}
          icon={BookOpen}
          title="חוברת מיזם"
          figure={`${filledChapters}/${totalChapters}`}
          caption="פרקים מולאו"
        />
      </div>

      {/* Admin notes (admin-only) */}
      <AdminNotesCard ventureId={ventureId} initialNotes={notes} />

      {/* Meeting summaries */}
      <Section
        title="סיכומי פגישות מנטור"
        description={`${sessionCount} סיכומי פגישות נרשמו עד כה`}
      >
        {sessions.length > 0 ? (
          <Rows>
            {sessions.map((s) => {
              const mentorName = s.mentor?.full_name || "מנטור";
              const authorName = s.summary_author?.full_name;
              const summary = (s.meeting_summary || "").trim();

              return (
                <Link
                  key={s.id}
                  href={`/sessions/${s.id}/feedback`}
                  className="block px-1 py-3.5 transition-colors hover:bg-muted"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="tabular inline-flex items-center gap-1 font-medium text-foreground">
                      <CalendarDays className="size-3.5 text-gray-400" />
                      {formatDate(s.session_date)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="size-3.5 text-gray-400" />
                      {mentorName}
                    </span>
                    {authorName && authorName !== mentorName && (
                      <span>נכתב ע״י {authorName}</span>
                    )}
                  </div>
                  {summary ? (
                    <p className="mt-1.5 max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                      {summary}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-gray-400">אין סיכום עדיין</p>
                  )}
                </Link>
              );
            })}
          </Rows>
        ) : (
          <EmptyState
            icon={MessageSquare}
            title="אין סיכומי פגישות עדיין"
            description="סיכומים שהמנטור או המיזם כותבים אחרי פגישה יופיעו כאן."
          />
        )}
      </Section>

      {/* Activity feed */}
      <Section
        title="פעילות"
        description="כל הפעילות שנרשמה במיזם זה"
        action={
          <span className="tabular text-muted-foreground">
            {totalActivity} אירועים
          </span>
        }
      >
        {activity.length > 0 ? (
          <>
            <div className="border-y border-line py-2">
              <VentureActivityFeed items={activity} audience="admin" />
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between">
                <PageLink
                  disabled={pageNum <= 1}
                  href={`/admin/ventures/${ventureId}?page=${pageNum - 1}`}
                  direction="prev"
                />
                <span className="tabular text-xs text-muted-foreground">
                  עמוד {pageNum} מתוך {totalPages}
                </span>
                <PageLink
                  disabled={pageNum >= totalPages}
                  href={`/admin/ventures/${ventureId}?page=${pageNum + 1}`}
                  direction="next"
                />
              </div>
            )}
          </>
        ) : (
          <EmptyState
            icon={ActivityIcon}
            title="אין פעילות עדיין"
            description="פעולות של חברי המיזם והמנטורים יירשמו כאן."
          />
        )}
      </Section>
    </>
  );
}

function CountTitle({ label, count }: { label: string; count: number }) {
  return (
    <span className="inline-flex items-baseline gap-2">
      {label}
      <span className="tabular text-sm font-normal text-muted-foreground">{count}</span>
    </span>
  );
}

function PersonRow({
  name,
  avatarUrl,
  meta,
}: {
  name: string | null;
  avatarUrl: string | null;
  meta?: string | null;
}) {
  return (
    <Row className="gap-3 py-2.5">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt=""
          className="size-8 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
          {(name || "?").charAt(0)}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
        {name}
      </span>
      {meta && <span className="shrink-0 text-xs text-muted-foreground">{meta}</span>}
    </Row>
  );
}

function QuickLink({
  href,
  icon: Icon,
  title,
  figure,
  caption,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  figure: string;
  caption: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl bg-well p-5 transition-colors hover:bg-muted"
    >
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Icon className="size-4 text-brand-ink" />
          {title}
        </p>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="tabular font-display text-3xl leading-none font-bold text-foreground">
            {figure}
          </span>
          <span className="text-xs text-muted-foreground">{caption}</span>
        </p>
      </div>
      <ChevronLeft className="size-5 shrink-0 text-gray-400 transition-transform group-hover:-translate-x-0.5" />
    </Link>
  );
}

function PageLink({
  disabled,
  href,
  direction,
}: {
  disabled: boolean;
  href: string;
  direction: "prev" | "next";
}) {
  // RTL: "next" page (higher number) goes right-to-left visually with ChevronLeft.
  const Icon = direction === "next" ? ChevronLeft : ChevronRight;
  const label = direction === "next" ? "הבא" : "הקודם";

  if (disabled) {
    return (
      <span className="inline-flex h-8 items-center gap-1 px-3 text-xs text-gray-400 opacity-60">
        {direction === "prev" && <Icon className="size-4" />}
        {label}
        {direction === "next" && <Icon className="size-4" />}
      </span>
    );
  }

  return (
    <Link href={href} className={buttonVariants({ variant: "outline", size: "sm" })}>
      {direction === "prev" && <Icon className="size-4" />}
      {label}
      {direction === "next" && <Icon className="size-4" />}
    </Link>
  );
}
