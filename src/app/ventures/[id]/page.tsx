import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Page, PageHeader, Section, Rows, Row, EmptyState } from "@/components/ui/page";
import { CheckCircle2, Circle, Table2, Plus } from "lucide-react";
import { TaskCategoryPie } from "@/components/task-category-pie";

export default async function VentureDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: ventureId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Check user is a mentor
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "mentor") redirect("/");

  // Check this venture is assigned to this mentor
  const { data: assignment } = await supabase
    .from("mentor_assignments")
    .select("id")
    .eq("mentor_id", user.id)
    .eq("venture_id", ventureId)
    .single();

  if (!assignment) redirect("/");

  // Get venture info
  const { data: venture } = await supabase
    .from("ventures")
    .select("*")
    .eq("id", ventureId)
    .single();

  if (!venture) redirect("/");

  // Get venture members
  const { data: members } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url, venture_role")
    .eq("venture_id", ventureId)
    .order("full_name");

  // Get opening check-ins (entry questionnaire) for venture members
  const memberIds = (members || []).map((m) => m.id);
  const { data: openingCheckins } = memberIds.length > 0
    ? await supabase
        .from("checkins")
        .select(
          "candidate_id, venture_name, venture_stage, expectations, most_important_outcome, main_goal_3m, mood, concerns, team_notes, background, program_goals, submitted_at"
        )
        .in("candidate_id", memberIds)
        .eq("type", "opening")
    : { data: [] };

  const checkinByMember = new Map(
    (openingCheckins || []).map((c) => [c.candidate_id, c])
  );

  // Venture tasks live in the workbook
  let allTasks: Array<{
    id: string;
    description: string;
    owner: string;
    deadline: string | null;
    completed: boolean;
  }> = [];

  // Venture tasks (from workbook)
  const { data: workbookTaskRows } = await supabase
    .from("workbook_entries")
    .select("id, data, position")
    .eq("venture_id", ventureId)
    .eq("sheet_key", "tasks")
    .order("position", { ascending: true });

  const taskRowsForPie = (workbookTaskRows || []).map((row) => ({
    data: (row.data || {}) as Record<string, unknown>,
  }));

  allTasks = (workbookTaskRows || []).map((row) => {
    const d = (row.data || {}) as Record<string, unknown>;
    return {
      id: row.id,
      description: typeof d.task === "string" ? d.task : "",
      owner: typeof d.assignee === "string" ? d.assignee : "",
      deadline: typeof d.due_date === "string" && d.due_date ? (d.due_date as string) : null,
      completed: d.done === true,
    };
  });

  const openTasks = allTasks.filter((t) => !t.completed);
  const completedTasks = allTasks.filter((t) => t.completed);

  // Get guide chapters + venture entries
  const { data: chapters } = await supabase
    .from("guide_chapters")
    .select("*")
    .order("chapter_number", { ascending: true });

  const { data: entries } = await supabase
    .from("venture_chapter_entries")
    .select("*")
    .eq("venture_id", ventureId);

  const entriesByChapter = new Map(
    (entries || []).map((e) => [e.chapter_id, e.content])
  );

  // Get sessions (with meeting summaries) for this venture
  const { data: sessions } = await supabase
    .from("mentor_sessions")
    .select(
      "id, session_date, meeting_summary, summary_submitted_at, summary_submitted_by"
    )
    .eq("mentor_id", user.id)
    .eq("venture_id", ventureId)
    .order("session_date", { ascending: false });

  const sessionIds = sessions?.map((s) => s.id) || [];

  // Mentor feedback per session (used to show "ממתין למשוב" badges)
  const { data: mentorFeedbackRows } = sessionIds.length > 0
    ? await supabase
        .from("session_feedback")
        .select("session_id, content, submitted_at")
        .in("session_id", sessionIds)
        .eq("role", "mentor")
    : { data: [] };

  const feedbackBySession = new Map(
    (mentorFeedbackRows || []).map((f) => [f.session_id, f])
  );

  const ownerLabel = (owner: string) => owner || "—";

  const filledCount = entries?.filter((e) => e.content).length || 0;

  const memberAvatar = (
    m: { avatar_url: string | null; full_name: string | null; email: string | null },
    size: string
  ) =>
    m.avatar_url ? (
      <img
        src={m.avatar_url}
        alt=""
        className={cn(size, "shrink-0 rounded-full object-cover")}
      />
    ) : (
      <span
        className={cn(
          size,
          "flex shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white"
        )}
      >
        {(m.full_name || m.email || "?").charAt(0)}
      </span>
    );

  return (
    <Page width="wide">
      <PageHeader
        title={venture.name}
        description={venture.description || undefined}
        back={{ href: "/", label: "חזרה למיזמים שלי" }}
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="text-sm text-muted-foreground">חברי המיזם:</span>
          {(members || []).map((m) => (
            <span key={m.id} className="inline-flex items-center gap-2 text-sm">
              {memberAvatar(m, "size-6")}
              <span className="font-medium text-foreground">
                {m.full_name || m.email}
              </span>
              {m.venture_role && (
                <span className="text-muted-foreground">{m.venture_role}</span>
              )}
            </span>
          ))}
          {(!members || members.length === 0) && (
            <span className="text-sm text-muted-foreground">אין חברים</span>
          )}
        </div>
      </PageHeader>

      {/* Workbook call to action */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-well px-5 py-4">
        <Table2 className="size-6 shrink-0 text-gray-400" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">טבלת העבודה של המיזם</p>
          <p className="text-sm text-muted-foreground">
            משימות, לקוחות, מתחרים, משקיעים, שוק ועוד
          </p>
        </div>
        <Link href={`/workbook?venture=${ventureId}`} className={buttonVariants()}>
          פתיחת טבלת העבודה
        </Link>
      </div>

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {/* Meeting summaries */}
          <Section
            title="סיכומי פגישות"
            description={`${sessions?.length || 0} פגישות. לחצו על סיכום כדי להגיב או לערוך משוב`}
            action={
              <Link
                href={`/sessions/new?venture=${ventureId}`}
                className={buttonVariants({ size: "sm" })}
              >
                <Plus />
                סיכום חדש
              </Link>
            }
          >
            {!sessions || sessions.length === 0 ? (
              <EmptyState
                title="אין סיכומי פגישות עדיין"
                description="אחרי הפגישה הבאה עם המיזם, אפשר להוסיף כאן סיכום חדש."
              />
            ) : (
              <Rows>
                {sessions.map((s) => {
                  const fb = feedbackBySession.get(s.id);
                  const summary = (s.meeting_summary || "").trim();
                  const preview =
                    summary.length > 220 ? summary.slice(0, 220) + "…" : summary;

                  return (
                    <Link
                      key={s.id}
                      href={`/sessions/${s.id}/feedback`}
                      className="-mx-3 block rounded-xl px-3 py-4 transition-colors hover:bg-muted"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {formatDate(s.session_date)}
                        </span>
                        {fb ? (
                          <Badge variant="success">
                            <CheckCircle2 />
                            המשוב שלך נשלח
                          </Badge>
                        ) : (
                          <Badge variant="warning">ממתין למשוב</Badge>
                        )}
                      </div>
                      {summary ? (
                        <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                          {preview}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-sm text-gray-400">אין סיכום עדיין</p>
                      )}
                    </Link>
                  );
                })}
              </Rows>
            )}
          </Section>

          {/* Tasks (read-only snapshot) */}
          <Section
            title="משימות"
            description={`${openTasks.length} פתוחות, ${completedTasks.length} הושלמו. לעריכה, פתחו את טבלת העבודה`}
          >
            {allTasks.length === 0 && (
              <p className="border-y border-line py-4 text-sm text-muted-foreground">
                אין משימות
              </p>
            )}

            {openTasks.length > 0 && (
              <div>
                <h3 className="mb-1 text-sm font-semibold text-muted-foreground">
                  פתוחות
                </h3>
                <Rows>
                  {openTasks.map((task) => (
                    <Row key={task.id} className="items-start gap-3">
                      <Circle className="mt-0.5 size-4 shrink-0 text-gray-400" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-foreground">{task.description}</p>
                        {(task.owner || task.deadline) && (
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            {task.owner && <span>{ownerLabel(task.owner)}</span>}
                            {task.owner && task.deadline && <span aria-hidden>·</span>}
                            {task.deadline && <span>{formatDate(task.deadline)}</span>}
                          </p>
                        )}
                      </div>
                    </Row>
                  ))}
                </Rows>
              </div>
            )}

            {completedTasks.length > 0 && (
              <div className={openTasks.length > 0 ? "mt-8" : undefined}>
                <h3 className="mb-1 text-sm font-semibold text-muted-foreground">
                  הושלמו
                </h3>
                <Rows>
                  {completedTasks.map((task) => (
                    <Row key={task.id} className="items-start gap-3">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-muted-foreground line-through">
                          {task.description}
                        </p>
                        {(task.owner || task.deadline) && (
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                            {task.owner && <span>{ownerLabel(task.owner)}</span>}
                            {task.owner && task.deadline && <span aria-hidden>·</span>}
                            {task.deadline && <span>{formatDate(task.deadline)}</span>}
                          </p>
                        )}
                      </div>
                    </Row>
                  ))}
                </Rows>
              </div>
            )}
          </Section>

          {/* Guide */}
          <Section
            title="חוברת מיזם"
            description={`${filledCount} מתוך ${chapters?.length || 0} פרקים מולאו`}
          >
            {!chapters || chapters.length === 0 ? (
              <p className="border-y border-line py-4 text-sm text-muted-foreground">
                אין פרקים במדריך
              </p>
            ) : (
              <Rows>
                {chapters.map((chapter) => {
                  const content = entriesByChapter.get(chapter.id);
                  const isFilled = !!content && content.trim() !== "";

                  return (
                    <Row key={chapter.id} className="items-start gap-3">
                      {isFilled ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                      ) : (
                        <Circle className="mt-0.5 size-4 shrink-0 text-gray-300" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">
                          פרק {chapter.chapter_number}: {chapter.title}
                        </p>
                        {isFilled ? (
                          <p className="mt-1 max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                            {content}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-gray-500">טרם מולא</p>
                        )}
                      </div>
                    </Row>
                  );
                })}
              </Rows>
            )}
          </Section>
        </div>

        <aside className="min-w-0">
          <Section>
            <TaskCategoryPie tasks={taskRowsForPie} />
          </Section>

          {/* Opening questionnaire (per member) */}
          <Section
            title="שאלון פתיחה"
            description="תשובות חברי המיזם בכניסה לתוכנית"
          >
            {!members || members.length === 0 ? (
              <p className="border-y border-line py-4 text-sm text-muted-foreground">
                אין חברי מיזם
              </p>
            ) : (
              <Rows>
                {members.map((m) => {
                  const c = checkinByMember.get(m.id);
                  return (
                    <div key={m.id} className="py-5">
                      <h3 className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                        {memberAvatar(m, "size-7")}
                        <span className="min-w-0">
                          {m.full_name || m.email}
                          {m.venture_role && (
                            <span className="font-normal text-muted-foreground">
                              {" · "}
                              {m.venture_role}
                            </span>
                          )}
                        </span>
                      </h3>

                      {c ? (
                        <dl className="mt-3 space-y-3">
                          {[
                            { label: "שם המיזם", value: c.venture_name },
                            { label: "שלב המיזם", value: c.venture_stage },
                            { label: "רקע", value: c.background },
                            { label: "מטרות מהתוכנית", value: c.program_goals },
                            { label: "ציפיות", value: c.expectations },
                            {
                              label: "התוצאה החשובה ביותר",
                              value: c.most_important_outcome,
                            },
                            { label: "מטרה ל-3 חודשים", value: c.main_goal_3m },
                            {
                              label: "מצב רוח",
                              value: c.mood ? `${c.mood}/5` : null,
                            },
                            { label: "חששות", value: c.concerns },
                            { label: "הערות צוות", value: c.team_notes },
                          ]
                            .filter((f) => f.value)
                            .map((field) => (
                              <div key={field.label}>
                                <dt className="text-xs text-muted-foreground">
                                  {field.label}
                                </dt>
                                <dd className="mt-0.5 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                                  {field.value}
                                </dd>
                              </div>
                            ))}
                        </dl>
                      ) : (
                        <p className="mt-2 text-sm text-muted-foreground">לא מילא/ה</p>
                      )}
                    </div>
                  );
                })}
              </Rows>
            )}
          </Section>
        </aside>
      </div>
    </Page>
  );
}
