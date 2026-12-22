import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  PageHeader,
  Section,
  Rows,
  Row,
  Stat,
  StatStrip,
  EmptyState,
} from "@/components/ui/page";
import {
  ListTodo,
  BookOpen,
  MessageSquare,
  CheckCircle2,
  Circle,
  CalendarDays,
  Users,
  Briefcase,
  Phone,
  ExternalLink,
} from "lucide-react";
import { TaskCategoryPie } from "@/components/task-category-pie";
import { clarityLabel, pilotLabel, prototypeLabel } from "@/lib/ending-checkin";

export default async function AdminCandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: candidateId } = await params;
  const supabase = await createClient();

  // Get candidate profile with cohort
  const { data: candidate } = await supabase
    .from("profiles")
    .select("*, cohort:cohorts(name), venture:ventures(id, name)")
    .eq("id", candidateId)
    .single();

  if (!candidate) redirect("/admin/users");

  const ventureId = candidate.venture_id;
  const ventureName = (candidate.venture as { id: string; name: string } | null)?.name;

  // Get assigned mentor (via venture)
  let mentorProfile: { full_name: string; email: string } | null = null;
  if (ventureId) {
    const { data: mentorAssignment } = await supabase
      .from("mentor_assignments")
      .select("*, mentor:profiles!mentor_assignments_mentor_id_fkey(full_name, email)")
      .eq("venture_id", ventureId)
      .limit(1)
      .maybeSingle();
    mentorProfile = mentorAssignment?.mentor as { full_name: string; email: string } | null;
  }

  // Get venture members
  let ventureMembers: { id: string; full_name: string }[] = [];
  if (ventureId) {
    const { data: members } = await supabase
      .from("profiles")
      .select("id, full_name")
      .eq("venture_id", ventureId)
      .neq("id", candidateId);
    ventureMembers = members || [];
  }

  // Get opening check-in
  const { data: openingCheckin } = await supabase
    .from("checkins")
    .select("*")
    .eq("candidate_id", candidateId)
    .eq("type", "opening")
    .limit(1)
    .maybeSingle();

  // Get ending (summary) check-in
  const { data: endingCheckin } = await supabase
    .from("checkins")
    .select("*")
    .eq("candidate_id", candidateId)
    .eq("type", "ending")
    .order("submitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Get venture tasks (from the workbook)
  type AdminTask = {
    id: string;
    description: string;
    owner: string;
    deadline: string;
    completed: boolean;
  };
  let workbookTasks: AdminTask[] = [];
  let taskRowsForPie: { data: Record<string, unknown> }[] = [];
  if (ventureId) {
    const { data } = await supabase
      .from("workbook_entries")
      .select("id, data, position, created_at")
      .eq("venture_id", ventureId)
      .eq("sheet_key", "tasks")
      .order("position", { ascending: true });
    workbookTasks = (data || []).map((row) => {
      const d = (row.data || {}) as Record<string, unknown>;
      return {
        id: row.id,
        description: typeof d.task === "string" ? d.task : "",
        owner: typeof d.assignee === "string" ? d.assignee : "",
        deadline: typeof d.due_date === "string" ? d.due_date : "",
        completed: d.done === true,
      };
    });
    taskRowsForPie = (data || []).map((row) => ({
      data: (row.data || {}) as Record<string, unknown>,
    }));
  }

  const allTasks = workbookTasks;
  const openTasks = allTasks.filter((t) => !t.completed);
  const completedTasks = allTasks.filter((t) => t.completed);

  // Get guide chapters + venture entries
  const { data: chapters } = await supabase
    .from("guide_chapters")
    .select("*")
    .order("chapter_number", { ascending: true });

  let entries: { chapter_id: string; content: string }[] = [];
  if (ventureId) {
    const { data } = await supabase
      .from("venture_chapter_entries")
      .select("*")
      .eq("venture_id", ventureId);
    entries = data || [];
  }

  const entriesByChapter = new Map(
    entries.map((e) => [e.chapter_id, e.content])
  );

  const filledChapters = entries.filter(
    (e) => e.content && e.content.trim() !== ""
  ).length;

  // Get session feedback for sessions with this candidate's venture
  let sessionFeedback: Array<{
    id: string;
    content: string;
    rating_focus: number | null;
    rating_progress: number | null;
    rating_preparedness: number | null;
    rating_initiative: number | null;
    rating_followthrough: number | null;
    session: { session_date: string; mentor_id: string } | null;
  }> = [];

  if (ventureId) {
    const { data: ventureSessions } = await supabase
      .from("mentor_sessions")
      .select("id")
      .eq("venture_id", ventureId);

    const sessionIds = ventureSessions?.map((s) => s.id) || [];

    if (sessionIds.length > 0) {
      const { data } = await supabase
        .from("session_feedback")
        .select("*, session:mentor_sessions(session_date, mentor_id)")
        .in("session_id", sessionIds)
        .eq("role", "mentor")
        .order("submitted_at", { ascending: false });
      sessionFeedback = (data || []) as typeof sessionFeedback;
    }
  }

  // Get mentor names for session feedback
  const mentorIds = [
    ...new Set(
      sessionFeedback.map((fb) => fb.session?.mentor_id).filter(Boolean) as string[]
    ),
  ];

  const { data: mentorProfiles } = mentorIds.length > 0
    ? await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", mentorIds)
    : { data: [] as never[] };

  const mentorNameMap = new Map(
    (mentorProfiles || []).map((p) => [p.id, p.full_name])
  );

  const cohortName = (candidate.cohort as { name: string } | null)?.name;

  const ownerLabel = (owner: string) => owner || "—";

  const openingFields = openingCheckin
    ? [
        { label: "שם המיזם", value: openingCheckin.venture_name },
        { label: "שלב המיזם", value: openingCheckin.venture_stage },
        { label: "ציפיות", value: openingCheckin.expectations },
        { label: "התוצאה החשובה ביותר", value: openingCheckin.most_important_outcome },
        { label: "מטרה ל-3 חודשים", value: openingCheckin.main_goal_3m },
        { label: "מצב רוח", value: openingCheckin.mood ? `${openingCheckin.mood}/5` : null },
        { label: "חששות", value: openingCheckin.concerns },
        { label: "הערות צוות", value: openingCheckin.team_notes },
      ]
    : null;

  const endingFields = endingCheckin
    ? [
        { label: "מוצר / אב-טיפוס להצגה", value: prototypeLabel(endingCheckin.has_prototype) },
        { label: "שיחות עם לקוחות / משתמשים", value: endingCheckin.customers_spoken != null ? String(endingCheckin.customers_spoken) : null },
        { label: "פיילוט בשטח", value: pilotLabel(endingCheckin.pilot_status) },
        { label: "בהירות הצעת הערך והבידול", value: endingCheckin.value_prop_clarity != null ? `${endingCheckin.value_prop_clarity}/5 · ${clarityLabel(endingCheckin.value_prop_clarity)}` : null },
        { label: "הערות לצוות", value: endingCheckin.team_notes },
      ]
    : null;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/users", label: "חזרה לניהול משתמשים" }}
        title={candidate.full_name || "ללא שם"}
      />

      {/* The person */}
      <div className="rounded-2xl bg-well p-5">
        <div className="flex flex-wrap items-center gap-4">
          {candidate.avatar_url ? (
            <img
              src={candidate.avatar_url}
              alt={candidate.full_name || ""}
              className="size-14 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-ink text-xl font-semibold text-white">
              {(candidate.full_name || "?").charAt(0)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-foreground" dir="ltr">
                {candidate.email}
              </p>
              {cohortName && <Badge variant="success">{cohortName}</Badge>}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
              {candidate.phone && (
                <a
                  href={`tel:${candidate.phone.replace(/-/g, "")}`}
                  className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-brand-ink"
                  dir="ltr"
                >
                  <Phone className="size-3.5" />
                  {candidate.phone}
                </a>
              )}
              {candidate.linkedin_url && (
                <a
                  href={candidate.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-brand-ink"
                  dir="ltr"
                >
                  LinkedIn
                  <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          </div>
        </div>
        {candidate.bio && (
          <p className="mt-4 max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
            {candidate.bio}
          </p>
        )}

        {/* Venture + Mentor info */}
        <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
          <div className="flex items-start gap-2">
            <Briefcase className="mt-0.5 size-4 shrink-0 text-gray-400" />
            <dt className="shrink-0 font-medium text-foreground">מיזם:</dt>
            <dd className="min-w-0">
              {ventureName ? (
                <span className="text-foreground">
                  {ventureName}
                  {ventureMembers.length > 0 && (
                    <span className="text-muted-foreground">
                      {" "}(עם {ventureMembers.map((m) => m.full_name).join(", ")})
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-muted-foreground">לא משובץ למיזם</span>
              )}
            </dd>
          </div>
          <div className="flex items-start gap-2">
            <Users className="mt-0.5 size-4 shrink-0 text-gray-400" />
            <dt className="shrink-0 font-medium text-foreground">מנטור/ית:</dt>
            <dd className="min-w-0">
              {mentorProfile ? (
                <span className="text-foreground">{mentorProfile.full_name}</span>
              ) : (
                <span className="text-muted-foreground">לא משובץ</span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      {/* Section 1: Overview */}
      <Section title="סקירה">
        <StatStrip>
          <Stat label="משימות פתוחות" value={openTasks.length} />
          <Stat label="משימות שהושלמו" value={completedTasks.length} />
          <Stat
            label="פרקי מדריך"
            value={`${filledChapters}/${chapters?.length || 0}`}
          />
        </StatStrip>
      </Section>

      {/* Section 2: Check-ins */}
      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <Section title="שאלון פתיחה">
          {openingFields ? (
            <FieldList fields={openingFields} />
          ) : (
            <p className="border-y border-line py-4 text-sm text-muted-foreground">
              לא מילא/ה
            </p>
          )}
        </Section>

        <Section title="שאלון סיכום" className="mt-0">
          {endingFields ? (
            <FieldList fields={endingFields} />
          ) : (
            <p className="border-y border-line py-4 text-sm text-muted-foreground">
              לא מילא/ה
            </p>
          )}
        </Section>
      </div>

      {/* Tasks-by-category pie */}
      {ventureId && (
        <Section>
          <TaskCategoryPie tasks={taskRowsForPie} />
        </Section>
      )}

      {/* Section 3: Tasks */}
      <Section
        title="משימות"
        description={`${openTasks.length} פתוחות, ${completedTasks.length} הושלמו`}
      >
        {openTasks.length > 0 && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-muted-foreground">פתוחות</p>
            <Rows>
              {openTasks.map((task) => (
                <Row key={task.id} className="items-start gap-3 py-2.5">
                  <Circle className="mt-0.5 size-4 shrink-0 text-gray-400" />
                  <p className="min-w-0 flex-1 text-sm text-foreground">
                    {task.description}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    {task.owner && (
                      <Badge variant="secondary">{ownerLabel(task.owner)}</Badge>
                    )}
                    {task.deadline && (
                      <span className="tabular text-xs text-muted-foreground">
                        {formatDate(task.deadline)}
                      </span>
                    )}
                  </div>
                </Row>
              ))}
            </Rows>
          </div>
        )}

        {completedTasks.length > 0 && (
          <div className={openTasks.length > 0 ? "mt-6" : undefined}>
            <p className="mb-1.5 text-sm font-medium text-muted-foreground">הושלמו</p>
            <Rows>
              {completedTasks.map((task) => (
                <Row key={task.id} className="items-start gap-3 py-2.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-ink" />
                  <p className="min-w-0 flex-1 text-sm text-muted-foreground line-through">
                    {task.description}
                  </p>
                  <div className="flex shrink-0 items-center gap-2">
                    {task.owner && (
                      <Badge variant="secondary">{ownerLabel(task.owner)}</Badge>
                    )}
                    {task.deadline && (
                      <span className="tabular text-xs text-gray-400">
                        {formatDate(task.deadline)}
                      </span>
                    )}
                  </div>
                </Row>
              ))}
            </Rows>
          </div>
        )}

        {allTasks.length === 0 && (
          <EmptyState
            icon={ListTodo}
            title="אין משימות"
            description="משימות שהמיזם מוסיף בטבלת העבודה יופיעו כאן."
          />
        )}
      </Section>

      {/* Section 4: Guide */}
      <Section
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            חוברת מיזם
            {ventureName && <Badge variant="ink">משותף למיזם</Badge>}
          </span>
        }
        description={`${filledChapters} מתוך ${chapters?.length || 0} פרקים מולאו`}
      >
        {!chapters || chapters.length === 0 ? (
          <EmptyState icon={BookOpen} title="אין פרקים במדריך" />
        ) : (
          <Rows>
            {chapters.map((chapter) => {
              const content = entriesByChapter.get(chapter.id);
              const isFilled = !!content && content.trim() !== "";

              return (
                <div key={chapter.id} className="py-3.5">
                  <div className="flex items-center gap-2">
                    <Badge variant={isFilled ? "success" : "secondary"}>
                      {isFilled ? "מולא" : "ריק"}
                    </Badge>
                    <p className="text-sm font-medium text-foreground">
                      פרק {chapter.chapter_number}: {chapter.title}
                    </p>
                  </div>
                  {isFilled ? (
                    <p className="mt-2 max-w-prose border-s-2 border-line ps-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                      {content}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-gray-400">טרם מולא</p>
                  )}
                </div>
              );
            })}
          </Rows>
        )}
      </Section>

      {/* Section 5: Session Feedback */}
      <Section
        title="משובי מנטורינג"
        description={`${sessionFeedback.length} משובים`}
      >
        {sessionFeedback.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="אין משובי מנטורינג"
            description="משובים שמנטורים ממלאים אחרי פגישות יופיעו כאן."
          />
        ) : (
          <Rows>
            {sessionFeedback.map((fb) => {
              const session = fb.session;
              const mentorName = session?.mentor_id
                ? mentorNameMap.get(session.mentor_id) || "---"
                : "---";

              return (
                <div key={fb.id} className="py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <CalendarDays className="size-4 text-gray-400" />
                    <span className="tabular text-xs text-muted-foreground">
                      {session?.session_date
                        ? formatDate(session.session_date)
                        : "---"}
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {mentorName}
                    </span>
                    {fb.rating_focus && (
                      <div className="ms-auto flex flex-wrap gap-1">
                        {[
                          { key: "rating_focus", label: "מיקוד" },
                          { key: "rating_progress", label: "התקדמות" },
                          { key: "rating_preparedness", label: "מוכנות" },
                          { key: "rating_initiative", label: "יוזמה" },
                          { key: "rating_followthrough", label: "יישום" },
                        ].map((r) => {
                          const val = fb[r.key as keyof typeof fb] as number | null;
                          if (!val) return null;
                          return (
                            <Badge key={r.key} variant="secondary">
                              {r.label}: {val}/5
                            </Badge>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {fb.content && (
                    <p className="mt-2 max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                      {fb.content}
                    </p>
                  )}
                </div>
              );
            })}
          </Rows>
        )}
      </Section>
    </>
  );
}

function FieldList({
  fields,
}: {
  fields: { label: string; value: string | null | undefined }[];
}) {
  return (
    <dl className="rows border-y border-line">
      {fields.map((field) => (
        <div key={field.label} className="py-3">
          <dt className="text-xs font-medium text-muted-foreground">{field.label}</dt>
          <dd className="mt-0.5 text-sm whitespace-pre-wrap text-foreground">
            {field.value || "---"}
          </dd>
        </div>
      ))}
    </dl>
  );
}
