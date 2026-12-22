import { createClient } from "@/lib/supabase/server";
import { cn, formatDate } from "@/lib/utils";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  PageHeader,
  Section,
  Rows,
  StatStrip,
  EmptyState,
} from "@/components/ui/page";
import {
  CheckCircle2,
  Circle,
  XCircle,
  ChevronLeft,
  BookOpen,
  ListTodo,
  Briefcase,
  Star,
  Info,
  AlertTriangle,
  Flame,
} from "lucide-react";
import { VentureActivityFeed } from "@/components/venture-activity-feed";
import { formatRelativeHe } from "@/lib/utils";
import type {
  VentureActivity,
  AdminVentureNote,
  AdminNoteSeverity,
  AdminBulkTask,
} from "@/lib/types";

const NOTE_SEVERITY_RANK: Record<AdminNoteSeverity, number> = {
  blocker: 0,
  watch: 1,
  info: 2,
};

const NOTE_SEVERITY_META: Record<
  AdminNoteSeverity,
  { label: string; variant: "secondary" | "warning" | "destructive"; icon: typeof Info }
> = {
  info: { label: "מידע", variant: "secondary", icon: Info },
  watch: { label: "מעקב", variant: "warning", icon: AlertTriangle },
  blocker: { label: "חוסם", variant: "destructive", icon: Flame },
};

export default async function AdminDashboard() {
  const supabase = await createClient();

  // Counts
  const [
    { count: totalCandidates },
    { count: totalMentors },
    { count: totalVisitors },
    { count: totalLectures },
    { count: totalVentures },
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "candidate"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "mentor"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "visitor"),
    supabase.from("lectures").select("*", { count: "exact", head: true }),
    supabase.from("ventures").select("*", { count: "exact", head: true }),
  ]);

  // All candidates with venture info
  const { data: candidates } = await supabase
    .from("profiles")
    .select("id, full_name, email, venture_id")
    .eq("role", "candidate")
    .order("full_name");

  // Guide progress per venture
  const { data: ventures } = await supabase
    .from("ventures")
    .select("id, name")
    .order("name");

  const { count: totalChapters } = await supabase
    .from("guide_chapters")
    .select("*", { count: "exact", head: true });

  const guideTotal = totalChapters || 13;

  const ventureGuideProgress = await Promise.all(
    (ventures || []).map(async (v) => {
      const [{ count }, { data: members }] = await Promise.all([
        supabase
          .from("venture_chapter_entries")
          .select("*", { count: "exact", head: true })
          .eq("venture_id", v.id)
          .neq("content", ""),
        supabase
          .from("profiles")
          .select("full_name, email")
          .eq("venture_id", v.id)
          .order("full_name"),
      ]);
      const memberNames = (members || [])
        .map((m) => m.full_name || m.email)
        .filter(Boolean)
        .join(", ");
      return { id: v.id, name: v.name, filled: count || 0, memberNames };
    })
  );

  // Recent mentor sessions with feedback
  const { data: recentSessions } = await supabase
    .from("mentor_sessions")
    .select("*, venture:ventures(name), mentor:profiles!mentor_sessions_mentor_id_fkey(full_name)")
    .order("session_date", { ascending: false })
    .limit(10);

  const sessionIds = recentSessions?.map((s) => s.id) || [];
  const { data: sessionFeedback } = await supabase
    .from("session_feedback")
    .select("session_id, submitted_by")
    .in("session_id", sessionIds.length > 0 ? sessionIds : ["none"]);

  const feedbackBySession = new Map<string, Set<string>>();
  sessionFeedback?.forEach((f) => {
    if (!feedbackBySession.has(f.session_id)) feedbackBySession.set(f.session_id, new Set());
    feedbackBySession.get(f.session_id)!.add(f.submitted_by);
  });

  // Recent workbook tasks across all ventures (open + done)
  const { data: recentTaskRows } = await supabase
    .from("workbook_entries")
    .select("id, data, updated_at, venture_id")
    .eq("sheet_key", "tasks")
    .order("updated_at", { ascending: false })
    .limit(15);

  const taskVentureIds = [...new Set((recentTaskRows || []).map((t) => t.venture_id))];
  const { data: taskVentures } = taskVentureIds.length > 0
    ? await supabase.from("ventures").select("id, name").in("id", taskVentureIds)
    : { data: [] };
  const ventureMap = new Map((taskVentures || []).map((v) => [v.id, v.name]));

  const recentTasks = (recentTaskRows || []).map((row) => {
    const data = (row.data || {}) as Record<string, unknown>;
    return {
      id: row.id,
      description: typeof data.task === "string" ? data.task : "",
      assignee: typeof data.assignee === "string" ? data.assignee : "",
      due_date: typeof data.due_date === "string" && data.due_date ? data.due_date : null,
      done: data.done === true,
      updated_at: row.updated_at,
      venture_id: row.venture_id,
    };
  });

  // Latest admin-broadcast task + per-venture completion status
  const { data: latestBulkRow } = await supabase
    .from("admin_bulk_tasks")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const latestBulk = latestBulkRow as AdminBulkTask | null;

  let latestBulkDoneByVenture = new Map<string, boolean>();
  if (latestBulk?.id) {
    const { data: bulkRows } = await supabase
      .from("workbook_entries")
      .select("venture_id, data")
      .eq("bulk_task_id", latestBulk.id);
    for (const r of (bulkRows || []) as { venture_id: string; data: Record<string, unknown> | null }[]) {
      latestBulkDoneByVenture.set(r.venture_id, r.data?.done === true);
    }
  }

  // Mentor meeting summaries in the last 14 days
  const twoWeeksAgo = new Date();
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
  const twoWeeksAgoIso = twoWeeksAgo.toISOString().slice(0, 10);

  const { data: weekSessions } = await supabase
    .from("mentor_sessions")
    .select("venture_id, session_date, meeting_summary, summary_submitted_at")
    .gte("session_date", twoWeeksAgoIso)
    .order("session_date", { ascending: false });

  const summarizedByVenture = new Map<
    string,
    { session_date: string; summary_submitted_at: string | null }
  >();
  (weekSessions || []).forEach((s) => {
    if ((s.meeting_summary || "").trim() === "") return;
    if (!summarizedByVenture.has(s.venture_id)) {
      summarizedByVenture.set(s.venture_id, {
        session_date: s.session_date,
        summary_submitted_at: s.summary_submitted_at,
      });
    }
  });

  const summarizedVentures = (ventures || []).filter((v) =>
    summarizedByVenture.has(v.id)
  );
  const notSummarizedVentures = (ventures || []).filter(
    (v) => !summarizedByVenture.has(v.id)
  );

  const latestBulkAssignedVentures = (ventures || []).filter((v) =>
    latestBulkDoneByVenture.has(v.id)
  );
  const latestBulkDoneVentures = latestBulkAssignedVentures.filter(
    (v) => latestBulkDoneByVenture.get(v.id) === true
  );
  const latestBulkPendingVentures = latestBulkAssignedVentures.filter(
    (v) => latestBulkDoneByVenture.get(v.id) !== true
  );

  // Member names per venture (for display alongside venture name)
  const membersByVenture = new Map<string, string[]>();
  (candidates || []).forEach((c) => {
    if (!c.venture_id) return;
    const name = (c.full_name || c.email || "").trim();
    if (!name) return;
    const list = membersByVenture.get(c.venture_id) || [];
    list.push(name);
    membersByVenture.set(c.venture_id, list);
  });

  // Cross-venture activity feed
  const { data: activityRows } = await supabase
    .from("venture_activity")
    .select(
      "*, actor:actor_id(id, full_name, avatar_url), venture:venture_id(id, name)"
    )
    .order("created_at", { ascending: false })
    .limit(30);
  const activity = (activityRows as VentureActivity[]) || [];

  // Open admin notes across all ventures
  const { data: openNoteRows } = await supabase
    .from("admin_venture_notes")
    .select(
      "*, author:author_id(id, full_name, avatar_url), venture:venture_id(id, name)"
    )
    .is("resolved_at", null);
  const openNotes = ((openNoteRows || []) as AdminVentureNote[]).sort((a, b) => {
    const rank = NOTE_SEVERITY_RANK[a.severity] - NOTE_SEVERITY_RANK[b.severity];
    if (rank !== 0) return rank;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return (
    <>
      <PageHeader title="סקירה כללית" />

      <StatStrip>
        <StatLink label="יזמים" value={totalCandidates || 0} href="/admin/candidates" />
        <StatLink label="מנטורים" value={totalMentors || 0} href="/admin/users" />
        <StatLink label="מאזינים" value={totalVisitors || 0} href="/admin/users" />
        <StatLink label="מיזמים פעילים" value={totalVentures || 0} href="/admin/ventures" />
        <StatLink label="סה״כ הרצאות" value={totalLectures || 0} href="/admin/lectures" />
      </StatStrip>

      {/* Open admin notes across all ventures */}
      {openNotes.length > 0 && (
        <Section
          title="הערות אדמין פתוחות"
          action={<Badge variant="warning">{openNotes.length} פתוחות</Badge>}
        >
          <Rows className="max-h-[360px] overflow-y-auto">
            {openNotes.map((note) => {
              const meta = NOTE_SEVERITY_META[note.severity];
              const Icon = meta.icon;
              const members = membersByVenture.get(note.venture_id) || [];
              const membersLabel = members.join(", ");
              return (
                <Link
                  key={note.id}
                  href={`/admin/ventures/${note.venture_id}#admin-notes`}
                  className="flex items-start gap-3 px-1 py-3 transition-colors hover:bg-muted"
                >
                  <Badge variant={meta.variant} className="mt-0.5">
                    <Icon />
                    {meta.label}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm whitespace-pre-wrap text-foreground">
                      {note.content}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {note.venture?.name || "מיזם"}
                      </span>
                      {membersLabel && (
                        <>
                          {" · "}
                          <span className="text-foreground">{membersLabel}</span>
                        </>
                      )}
                      {" · "}
                      {note.author?.full_name || "אדמין"}
                      {" · "}
                      {formatRelativeHe(note.created_at)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </Rows>
        </Section>
      )}

      {/* Cross-venture activity feed */}
      <Section
        title="פעילות אחרונה בכל המיזמים"
        action={
          <span className="tabular text-muted-foreground">
            {activity.length} אירועים
          </span>
        }
      >
        <div className="max-h-[420px] overflow-y-auto border-y border-line py-2 pe-1">
          <VentureActivityFeed items={activity} showVenture audience="admin" />
        </div>
      </Section>

      {/* Two column layout */}
      <div className="mt-12 grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-2">
        <div className="min-w-0">
          {/* Latest admin-broadcast task: per-venture completion */}
          {latestBulk && latestBulkAssignedVentures.length > 0 && (
            <Section
              title="המשימה האחרונה: סטטוס ביצוע"
              action={
                <span className="tabular font-semibold text-foreground">
                  {latestBulkDoneVentures.length} / {latestBulkAssignedVentures.length}
                </span>
              }
            >
              <p className="line-clamp-2 text-sm whitespace-pre-wrap text-foreground">
                {latestBulk.task_text}
              </p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                {latestBulk.category && <span>קטגוריה: {latestBulk.category}</span>}
                {latestBulk.due_date && <span>יעד: {formatDate(latestBulk.due_date)}</span>}
                <span>נשלח: {formatDate(latestBulk.created_at)}</span>
              </div>
              <ProgressBar
                className="mt-4"
                value={
                  latestBulkAssignedVentures.length
                    ? (latestBulkDoneVentures.length / latestBulkAssignedVentures.length) * 100
                    : 0
                }
              />

              {latestBulkPendingVentures.length > 0 && (
                <StatusGroup label={`טרם השלימו (${latestBulkPendingVentures.length})`}>
                  {latestBulkPendingVentures.map((v) => (
                    <StatusRow
                      key={v.id}
                      href={`/workbook?venture=${v.id}&sheet=tasks`}
                      done={false}
                      name={v.name}
                      members={membersByVenture.get(v.id) || []}
                    />
                  ))}
                </StatusGroup>
              )}

              {latestBulkDoneVentures.length > 0 && (
                <StatusGroup label={`השלימו (${latestBulkDoneVentures.length})`}>
                  {latestBulkDoneVentures.map((v) => (
                    <StatusRow
                      key={v.id}
                      href={`/workbook?venture=${v.id}&sheet=tasks`}
                      done
                      name={v.name}
                      members={membersByVenture.get(v.id) || []}
                    />
                  ))}
                </StatusGroup>
              )}
            </Section>
          )}

          {/* Guide progress per venture */}
          <Section title="התקדמות במדריך">
            {ventureGuideProgress.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="אין מיזמים עדיין"
                description="אחרי שיוקמו מיזמים, ההתקדמות שלהם במדריך תופיע כאן."
              />
            ) : (
              <Rows>
                {ventureGuideProgress.map((v) => {
                  const percent = Math.round((v.filled / guideTotal) * 100);
                  return (
                    <Link
                      key={v.id}
                      href={`/guide?venture=${v.id}`}
                      className="block px-1 py-3 transition-colors hover:bg-muted"
                    >
                      <div className="mb-2 flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-medium text-foreground">
                          {v.name}
                          {v.memberNames && (
                            <span className="font-normal text-muted-foreground">
                              {" · "}
                              {v.memberNames}
                            </span>
                          )}
                        </span>
                        <span className="tabular shrink-0 text-xs text-muted-foreground">
                          {v.filled}/{guideTotal}
                        </span>
                      </div>
                      <ProgressBar
                        value={percent}
                        tone={
                          percent === 100
                            ? "bg-brand"
                            : percent > 50
                              ? "bg-brand/70"
                              : "bg-ink/40"
                        }
                      />
                    </Link>
                  );
                })}
              </Rows>
            )}
          </Section>
        </div>

        <div className="min-w-0">
          {/* Mentor meeting summaries, last 14 days */}
          <Section
            title="סיכומי פגישת מנטור"
            description="שבועיים אחרונים"
            action={
              <span className="tabular font-semibold text-foreground">
                {summarizedVentures.length} / {ventures?.length || 0}
              </span>
            }
          >
            <ProgressBar
              value={
                ventures?.length
                  ? (summarizedVentures.length / ventures.length) * 100
                  : 0
              }
            />

            {notSummarizedVentures.length > 0 && (
              <StatusGroup label={`לא סיכמו (${notSummarizedVentures.length})`}>
                {notSummarizedVentures.map((v) => (
                  <StatusRow
                    key={v.id}
                    href={`/ventures/${v.id}`}
                    done={false}
                    name={v.name}
                    members={membersByVenture.get(v.id) || []}
                  />
                ))}
              </StatusGroup>
            )}

            {summarizedVentures.length > 0 && (
              <StatusGroup label={`סיכמו (${summarizedVentures.length})`}>
                {summarizedVentures.map((v) => {
                  const info = summarizedByVenture.get(v.id)!;
                  return (
                    <StatusRow
                      key={v.id}
                      href={`/ventures/${v.id}`}
                      done
                      name={v.name}
                      members={membersByVenture.get(v.id) || []}
                      meta={formatDate(info.session_date)}
                    />
                  );
                })}
              </StatusGroup>
            )}
          </Section>

          {/* Recent mentor sessions */}
          <Section
            title="משובי מנטורים"
            action={
              <Link
                href="/admin/feedback"
                className="inline-flex items-center gap-1 text-brand-ink underline-offset-4 hover:underline"
              >
                צפייה בכל המשובים
                <ChevronLeft className="size-3.5" />
              </Link>
            }
          >
            {!recentSessions || recentSessions.length === 0 ? (
              <EmptyState
                icon={Star}
                title="אין פגישות עדיין"
                description="פגישות מנטור והמשובים עליהן יופיעו כאן."
              />
            ) : (
              <Rows>
                {recentSessions.map((session) => {
                  const venture = session.venture as { name: string } | null;
                  const mentor = session.mentor as { full_name: string } | null;
                  const hasFeedback = feedbackBySession.has(session.id);

                  return (
                    <Link
                      key={session.id}
                      href={`/sessions/${session.id}/feedback`}
                      className="flex items-center justify-between gap-3 px-1 py-2.5 transition-colors hover:bg-muted"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {venture?.name || "מיזם"} ← {mentor?.full_name || "מנטור"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(session.session_date)}
                        </p>
                      </div>
                      <Badge variant={hasFeedback ? "success" : "secondary"}>
                        {hasFeedback ? "✓ משוב" : "ממתין"}
                      </Badge>
                    </Link>
                  );
                })}
              </Rows>
            )}
          </Section>

          {/* Recent workbook tasks (open + done) */}
          <Section
            title="משימות מטבלת העבודה"
            action={
              <span className="tabular text-muted-foreground">
                {recentTasks.length} אחרונות
              </span>
            }
          >
            {!recentTasks || recentTasks.length === 0 ? (
              <EmptyState
                icon={ListTodo}
                title="אין משימות בטבלת העבודה"
                description="משימות שהמיזמים מוסיפים או מעדכנים יופיעו כאן."
              />
            ) : (
              <Rows>
                {recentTasks.map((task) => {
                  const ventureName = ventureMap.get(task.venture_id) || "מיזם";

                  return (
                    <Link
                      key={task.id}
                      href={`/workbook?venture=${task.venture_id}&sheet=tasks`}
                      className="flex items-start gap-2.5 px-1 py-2.5 transition-colors hover:bg-muted"
                    >
                      {task.done ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                      ) : (
                        <Circle className="mt-0.5 size-4 shrink-0 text-gray-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p
                          className={`line-clamp-1 text-sm ${
                            task.done
                              ? "text-muted-foreground line-through"
                              : "text-foreground"
                          }`}
                        >
                          {task.description || "ללא תיאור"}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 font-medium text-foreground">
                            <Briefcase className="size-3" />
                            {ventureName}
                          </span>
                          {task.assignee && <span>{task.assignee}</span>}
                          {task.due_date && (
                            <span>יעד: {formatDate(task.due_date)}</span>
                          )}
                          <span className="text-gray-400">
                            עודכן {formatDate(task.updated_at)}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </Rows>
            )}
          </Section>
        </div>
      </div>
    </>
  );
}

/** A figure in the overview strip that links to the screen behind it. */
function StatLink({
  label,
  value,
  href,
}: {
  label: string;
  value: number;
  href: string;
}) {
  return (
    <div className="min-w-0 px-5 py-1 first:ps-0 max-sm:odd:ps-0">
      <Link href={href} className="group block">
        <dt className="text-sm text-muted-foreground transition-colors group-hover:text-foreground">
          {label}
        </dt>
        <dd className="tabular mt-1 font-display text-4xl leading-none font-bold text-foreground transition-colors group-hover:text-brand-ink">
          {value}
        </dd>
      </Link>
    </div>
  );
}

function ProgressBar({
  value,
  tone = "bg-brand",
  className,
}: {
  value: number;
  tone?: string;
  className?: string;
}) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div
        className={cn("h-full rounded-full transition-all", tone)}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

function StatusGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-5">
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</p>
      <Rows>{children}</Rows>
    </div>
  );
}

function StatusRow({
  href,
  done,
  name,
  members,
  meta,
}: {
  href: string;
  done: boolean;
  name: string;
  members: string[];
  meta?: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 px-1 py-2 text-sm transition-colors hover:bg-muted"
    >
      {done ? (
        <CheckCircle2 className="size-4 shrink-0 text-brand-ink" />
      ) : (
        <XCircle className="size-4 shrink-0 text-destructive" />
      )}
      <span className="min-w-0 flex-1 truncate text-foreground">
        {name}
        {members.length > 0 && (
          <span className="text-muted-foreground">
            {" · "}
            {members.join(", ")}
          </span>
        )}
      </span>
      {meta && (
        <span className="tabular shrink-0 text-xs text-muted-foreground">{meta}</span>
      )}
    </Link>
  );
}
