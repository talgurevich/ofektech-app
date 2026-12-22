"use client";

import { createClient } from "@/lib/supabase/client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Page, PageHeader, Section, EmptyState } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DetailSkeleton } from "@/components/skeletons";
import { MessageSquare, ArrowRight, ArrowLeft, Pencil } from "lucide-react";
import { toast } from "sonner";
import { cn, formatDate } from "@/lib/utils";

interface Feedback {
  content: string;
  role: string;
  submitted_by: string;
  submitted_at: string;
  rating_focus: number | null;
  rating_progress: number | null;
  rating_preparedness: number | null;
  rating_initiative: number | null;
  rating_followthrough: number | null;
}

interface Session {
  session_date: string;
  venture_id: string;
  mentor_id: string;
  meeting_summary: string;
  summary_submitted_at: string | null;
  summary_submitted_by: string | null;
  venture: { name: string } | null;
  mentor: { full_name: string } | null;
  summary_author: { full_name: string } | null;
}

const RATING_QUESTIONS = [
  { key: "rating_focus", label: "מיקוד", question: "האם היזמים מרוכזים ומכוונים למטרה?" },
  { key: "rating_progress", label: "התקדמות", question: "כמה התקדם המיזם מאז הפגישה האחרונה?" },
  { key: "rating_preparedness", label: "מוכנות", question: "האם הצוות הגיע מוכן לפגישה?" },
  { key: "rating_initiative", label: "יוזמה", question: "כמה יוזמה מגלה הצוות?" },
  { key: "rating_followthrough", label: "יישום", question: "כמה מהמשימות מהפגישה הקודמת יושמו?" },
];

const RATING_LABELS = [
  { v: "1", label: "נמוך" },
  { v: "2", label: "מתחת" },
  { v: "3", label: "סביר" },
  { v: "4", label: "טוב" },
  { v: "5", label: "מצוין" },
];

const STEPS = [
  { id: "ratings", title: "דירוג" },
  { id: "content", title: "משוב כתוב" },
];

export default function SessionFeedbackPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = createClient();
  const [session, setSession] = useState<Session | null>(null);
  const [ventureMembers, setVentureMembers] = useState<{ id: string; full_name: string }[]>([]);
  const [userId, setUserId] = useState("");
  const [myRole, setMyRole] = useState("");
  const [mentorFeedback, setMentorFeedback] = useState<Feedback | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [step, setStep] = useState(0);

  const [formData, setFormData] = useState({
    content: "",
    rating_focus: "",
    rating_progress: "",
    rating_preparedness: "",
    rating_initiative: "",
    rating_followthrough: "",
  });

  function updateField(name: string, value: string) {
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  useEffect(() => {
    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      if (profile?.role === "visitor") {
        router.replace("/");
        return;
      }
      if (profile) setMyRole(profile.role);

      const { data: sess } = await supabase
        .from("mentor_sessions")
        .select(
          "session_date, venture_id, mentor_id, meeting_summary, summary_submitted_at, summary_submitted_by, venture:ventures(name), mentor:profiles!mentor_sessions_mentor_id_fkey(full_name), summary_author:profiles!mentor_sessions_summary_submitted_by_fkey(full_name)"
        )
        .eq("id", id)
        .single<Session>();
      if (sess) {
        setSession(sess);

        if (sess.venture_id) {
          const { data: members } = await supabase
            .from("profiles")
            .select("id, full_name")
            .eq("venture_id", sess.venture_id);
          if (members) setVentureMembers(members);
        }
      }

      const { data: mentorFb } = await supabase
        .from("session_feedback")
        .select("*")
        .eq("session_id", id)
        .eq("role", "mentor")
        .maybeSingle();

      if (mentorFb) {
        setMentorFeedback(mentorFb as Feedback);
        if (mentorFb.submitted_by === user.id) {
          setFormData({
            content: mentorFb.content || "",
            rating_focus: mentorFb.rating_focus ? String(mentorFb.rating_focus) : "",
            rating_progress: mentorFb.rating_progress ? String(mentorFb.rating_progress) : "",
            rating_preparedness: mentorFb.rating_preparedness ? String(mentorFb.rating_preparedness) : "",
            rating_initiative: mentorFb.rating_initiative ? String(mentorFb.rating_initiative) : "",
            rating_followthrough: mentorFb.rating_followthrough ? String(mentorFb.rating_followthrough) : "",
          });
        }
      }
    }
    load();
  }, [id, supabase, router]);

  async function handleSubmit() {
    setLoading(true);
    setError("");

    const payload: Record<string, unknown> = {
      session_id: id,
      submitted_by: userId,
      role: "mentor",
      content: formData.content,
      rating_focus: Number(formData.rating_focus) || null,
      rating_progress: Number(formData.rating_progress) || null,
      rating_preparedness: Number(formData.rating_preparedness) || null,
      rating_initiative: Number(formData.rating_initiative) || null,
      rating_followthrough: Number(formData.rating_followthrough) || null,
    };

    const { error: err } = await supabase
      .from("session_feedback")
      .upsert(payload, { onConflict: "session_id,submitted_by" });

    if (err) {
      setError("שגיאה בשמירה");
      toast.error("שמירת המשוב נכשלה");
      setLoading(false);
      return;
    }

    if (session) {
      for (const member of ventureMembers) {
        await fetch("/api/notifications/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetUserId: member.id,
            type: "feedback",
            title: "משוב חדש מהמנטור שלך",
            body: `${session.mentor?.full_name || "המנטור"} הגיב/ה לסיכום הפגישה`,
            link: `/sessions/${id}/feedback`,
          }),
        });
      }
    }

    fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "mentor_feedback",
        description: "משוב חדש על סיכום פגישה",
      }),
    });

    toast.success("המשוב נשלח");
    router.push("/");
    router.refresh();
  }

  if (!session) {
    return <DetailSkeleton width="narrow" />;
  }

  const ventureName = session.venture?.name || "מיזם";
  const mentorName = session.mentor?.full_name || "מנטור";
  const summaryAuthor = session.summary_author?.full_name || "המיזם";
  const canMentorRespond = myRole === "mentor" || myRole === "admin";
  const hasMentorFeedback = !!mentorFeedback;
  const showMentorEditor = canMentorRespond && (!hasMentorFeedback || isEditing);
  const isLast = step === STEPS.length - 1;

  return (
    <Page width="narrow">
      <PageHeader
        back={{ href: "/", label: "חזרה לפורטל" }}
        title="פגישת מנטורינג"
        description={`${ventureName}, ${formatDate(session.session_date)}`}
      />

      <Section title="סיכום הפגישה">
        {session.meeting_summary ? (
          <>
            <p className="max-w-prose text-base leading-relaxed whitespace-pre-wrap text-foreground">
              {session.meeting_summary}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              נכתב על ידי {summaryAuthor}
              {session.summary_submitted_at &&
                `, ${formatDate(session.summary_submitted_at)}`}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">אין סיכום עדיין</p>
        )}
      </Section>

      {/* Mentor feedback: viewer or editor */}
      {hasMentorFeedback && !isEditing && mentorFeedback && (
        <Section
          title={`משוב המנטור, ${mentorName}`}
          description={formatDate(mentorFeedback.submitted_at)}
          action={
            canMentorRespond &&
            mentorFeedback.submitted_by === userId && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsEditing(true);
                  setStep(0);
                }}
              >
                <Pencil />
                עריכה
              </Button>
            )
          }
        >
          <dl className="grid grid-cols-3 gap-x-4 gap-y-5 border-y border-line py-5 sm:grid-cols-5">
            {RATING_QUESTIONS.map((q) => {
              const val = mentorFeedback[q.key as keyof Feedback] as number | null;
              return (
                <div key={q.key} className="min-w-0">
                  <dt className="text-sm text-muted-foreground">{q.label}</dt>
                  <dd
                    className="tabular mt-1 font-display text-2xl leading-none font-bold text-foreground"
                    title={val ? RATING_LABELS[val - 1].label : undefined}
                  >
                    {val ? (
                      <>
                        {val}
                        <span className="text-base font-normal text-gray-400">
                          /5
                        </span>
                      </>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
          {mentorFeedback.content && (
            <p className="mt-5 max-w-prose text-base leading-relaxed whitespace-pre-wrap text-foreground">
              {mentorFeedback.content}
            </p>
          )}
        </Section>
      )}

      {showMentorEditor && (
        <Section>
          <div className="rounded-2xl bg-well p-5 md:p-6">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-lg font-semibold text-foreground">
                {step === 0 ? "דרג/י את המיזם" : "משוב כתוב"}
              </h2>
              <p className="tabular shrink-0 text-sm text-muted-foreground">
                שלב {step + 1} מתוך {STEPS.length}
              </p>
            </div>
            <div className="mt-3 flex gap-1.5">
              {STEPS.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => setStep(i)}
                  aria-label={s.title}
                  className={cn(
                    "h-1.5 flex-1 rounded-full transition-colors",
                    i <= step ? "bg-brand" : "bg-ink/10"
                  )}
                />
              ))}
            </div>

            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            {step === 0 && (
              <div className="mt-6 space-y-6">
                {RATING_QUESTIONS.map((q) => (
                  <fieldset key={q.key}>
                    <legend className="mb-2.5 text-sm font-medium text-foreground">
                      {q.question}
                    </legend>
                    <div className="flex gap-1.5">
                      {RATING_LABELS.map((opt) => {
                        const selected =
                          formData[q.key as keyof typeof formData] === opt.v;
                        return (
                          <button
                            key={opt.v}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => updateField(q.key, opt.v)}
                            className={cn(
                              "flex h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-xl text-xs font-medium transition-colors sm:text-sm",
                              selected
                                ? "bg-primary text-primary-foreground"
                                : "bg-background text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>
            )}

            {step === 1 && (
              <div className="mt-6 space-y-2">
                <Label htmlFor="feedback-content" className="sr-only">
                  משוב כתוב
                </Label>
                <Textarea
                  id="feedback-content"
                  value={formData.content}
                  onChange={(e) => updateField("content", e.target.value)}
                  rows={6}
                  placeholder="התייחסות לסיכום, המלצות, נקודות לשיפור..."
                />
              </div>
            )}

            <div className="mt-8 flex items-center justify-between gap-3">
              <Button
                variant="ghost"
                onClick={() => {
                  if (step === 0) {
                    if (isEditing) setIsEditing(false);
                    else router.push("/");
                  } else {
                    setStep(step - 1);
                  }
                }}
              >
                {step > 0 && <ArrowRight />}
                {step === 0 ? "ביטול" : "הקודם"}
              </Button>

              {isLast ? (
                <Button variant="brand" onClick={handleSubmit} loading={loading}>
                  שליחת המשוב
                </Button>
              ) : (
                <Button onClick={() => setStep(step + 1)}>
                  הבא
                  <ArrowLeft />
                </Button>
              )}
            </div>
          </div>
        </Section>
      )}

      {!hasMentorFeedback && !canMentorRespond && (
        <Section title="משוב המנטור">
          <EmptyState
            icon={MessageSquare}
            title={`ממתין למשוב מ${mentorName}`}
            description="כשהמשוב יישלח, הוא יופיע כאן ותקבלו התראה."
          />
        </Section>
      )}
    </Page>
  );
}
