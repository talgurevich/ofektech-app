"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { logActivity } from "@/lib/activity";
import { Page, PageHeader, Rows } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormSkeleton } from "@/components/skeletons";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";

type AssignedMentor = {
  mentor_id: string;
  mentor: { id: string; full_name: string | null } | null;
};

type VentureOption = {
  id: string;
  name: string;
};

function NewSessionForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<string>("");
  const [ventureId, setVentureId] = useState<string | null>(null);
  const [ventureName, setVentureName] = useState<string>("");
  // Candidate flow: assigned mentor for the venture.
  // Mentor flow: the mentor is the current user.
  const [mentor, setMentor] = useState<{ id: string; name: string } | null>(null);
  // For mentor flow: list of assigned ventures + members for notifications.
  const [mentorVentures, setMentorVentures] = useState<VentureOption[]>([]);
  const [ventureMembers, setVentureMembers] = useState<{ id: string }[]>([]);
  const [sessionDate, setSessionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [summary, setSummary] = useState("");

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, venture_id, full_name")
        .eq("id", user.id)
        .single();
      if (!profile) {
        router.replace("/login");
        return;
      }
      setUserId(user.id);
      setRole(profile.role);

      if (profile.role === "candidate") {
        if (!profile.venture_id) {
          router.replace("/");
          return;
        }
        setVentureId(profile.venture_id);

        const { data: venture } = await supabase
          .from("ventures")
          .select("name")
          .eq("id", profile.venture_id)
          .single();
        if (venture) setVentureName(venture.name);

        // Find the venture's assigned mentor
        const { data: assignment } = await supabase
          .from("mentor_assignments")
          .select(
            "mentor_id, mentor:profiles!mentor_assignments_mentor_id_fkey(id, full_name)"
          )
          .eq("venture_id", profile.venture_id)
          .limit(1)
          .maybeSingle<AssignedMentor>();
        if (assignment?.mentor) {
          setMentor({
            id: assignment.mentor.id,
            name: assignment.mentor.full_name || "מנטור",
          });
        }
        setReady(true);
        return;
      }

      if (profile.role === "mentor") {
        // Mentor: pick from assigned ventures
        const { data: assignments } = await supabase
          .from("mentor_assignments")
          .select("venture:ventures(id, name)")
          .eq("mentor_id", user.id);

        const ventures: VentureOption[] = (assignments || [])
          .map((a) => a.venture as unknown as VentureOption | null)
          .filter((v): v is VentureOption => !!v && !!v.id);

        if (ventures.length === 0) {
          router.replace("/");
          return;
        }

        setMentorVentures(ventures);
        setMentor({ id: user.id, name: profile.full_name || "מנטור" });

        // Pre-select via ?venture= or if there's only one
        const queryVenture = searchParams.get("venture");
        const initial =
          (queryVenture && ventures.find((v) => v.id === queryVenture)) ||
          (ventures.length === 1 ? ventures[0] : null);
        if (initial) {
          await selectVentureForMentor(initial.id, initial.name);
        }
        setReady(true);
        return;
      }

      // Admins / visitors don't write summaries here.
      router.replace("/");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function selectVentureForMentor(id: string, name: string) {
    setVentureId(id);
    setVentureName(name);
    const { data: members } = await supabase
      .from("profiles")
      .select("id")
      .eq("venture_id", id);
    setVentureMembers(members || []);
  }

  async function handleSubmit() {
    if (!ventureId || !mentor || !summary.trim()) {
      setError("נא לוודא שנבחר מיזם ושהסיכום אינו ריק");
      return;
    }
    setLoading(true);
    setError("");

    const nowIso = new Date().toISOString();
    const { data: session, error: sessionErr } = await supabase
      .from("mentor_sessions")
      .insert({
        venture_id: ventureId,
        mentor_id: mentor.id,
        session_date: sessionDate,
        created_by: userId,
        meeting_summary: summary.trim(),
        summary_submitted_at: nowIso,
        summary_submitted_by: userId,
      })
      .select("id")
      .single();

    if (sessionErr || !session) {
      setError(sessionErr?.message || "שגיאה ביצירת סיכום הפגישה");
      toast.error("שליחת הסיכום נכשלה");
      setLoading(false);
      return;
    }

    logActivity(supabase, {
      ventureId,
      kind: "meeting_summary_submitted",
      summary:
        role === "mentor"
          ? "הגיש/ה סיכום פגישה (מנטור)"
          : "הגיש/ה סיכום פגישה",
      metadata: { session_id: session.id, session_date: sessionDate },
    });

    if (role === "candidate") {
      // Notify the venture's mentor
      fetch("/api/notifications/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: mentor.id,
          type: "feedback",
          title: "סיכום פגישה חדש",
          body: `סיכום פגישה חדש ממיזם ${ventureName} ממתין למשוב שלך`,
          link: `/sessions/${session.id}/feedback`,
        }),
      });
    } else if (role === "mentor") {
      // Notify all venture members that the mentor wrote a summary
      for (const member of ventureMembers) {
        if (member.id === userId) continue;
        fetch("/api/notifications/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetUserId: member.id,
            type: "feedback",
            title: "סיכום פגישה מהמנטור",
            body: `${mentor.name} הוסיף/ה סיכום פגישה למיזם`,
            link: `/sessions/${session.id}/feedback`,
          }),
        });
      }
    }

    toast.success("הסיכום נשלח");
    router.push(`/sessions/${session.id}/feedback`);
    router.refresh();
  }

  if (!ready) {
    return <FormSkeleton fields={3} />;
  }

  const back = { href: "/", label: "חזרה" };

  // Mentor with multiple ventures and no selection yet: show picker
  if (role === "mentor" && !ventureId) {
    return (
      <Page width="narrow">
        <PageHeader
          back={back}
          title="סיכום פגישת מנטורינג"
          description="בחרו את המיזם שעבורו תרצו לכתוב סיכום פגישה."
        />
        <Rows>
          {mentorVentures.map((v) => (
            <button
              key={v.id}
              onClick={() => selectVentureForMentor(v.id, v.name)}
              className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-xl px-3 py-3.5 text-start transition-colors hover:bg-muted"
            >
              <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                {v.name}
              </span>
              <ChevronLeft className="size-4 shrink-0 text-gray-400" />
            </button>
          ))}
        </Rows>
      </Page>
    );
  }

  return (
    <Page width="narrow">
      <PageHeader
        back={back}
        title="סיכום פגישת מנטורינג"
        description={
          role === "mentor"
            ? "רשמו את סיכום הפגישה מנקודת מבטכם. חברי המיזם יראו את הסיכום."
            : "רשמו את סיכום הפגישה. המנטור/ית יראה/תראה ויגיש/תגיש משוב."
        }
      />

      <div className="space-y-6">
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="session-venture">מיזם</Label>
            {role === "mentor" && mentorVentures.length > 1 ? (
              <select
                id="session-venture"
                value={ventureId || ""}
                onChange={(e) => {
                  const next = mentorVentures.find((v) => v.id === e.target.value);
                  if (next) selectVentureForMentor(next.id, next.name);
                }}
                className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground transition-colors outline-none hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40"
              >
                {mentorVentures.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            ) : (
              <p
                id="session-venture"
                className="flex h-10 items-center text-base font-medium text-foreground"
              >
                {ventureName || "לא נבחר מיזם"}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="session-date">תאריך הפגישה</Label>
            <Input
              id="session-date"
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              dir="ltr"
            />
          </div>
        </div>

        {role === "candidate" &&
          (mentor ? (
            <p className="text-sm text-muted-foreground">
              ייפתח משוב עבור{" "}
              <span className="font-medium text-foreground">{mentor.name}</span>
            </p>
          ) : (
            <p className="rounded-xl bg-warning/20 px-4 py-3 text-sm text-warning-ink">
              המיזם שלכם אינו משויך למנטור עדיין. פנו לצוות התוכנית.
            </p>
          ))}

        <div className="space-y-2">
          <Label htmlFor="session-summary">סיכום הפגישה</Label>
          <Textarea
            id="session-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            rows={10}
            placeholder="על מה דיברתם? אילו החלטות התקבלו? מה המשימות להמשך?"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <Button variant="ghost" onClick={() => router.push("/")}>
            ביטול
          </Button>
          <Button
            variant="brand"
            onClick={handleSubmit}
            loading={loading}
            disabled={!summary.trim() || !mentor || !ventureId}
          >
            שליחת הסיכום
          </Button>
        </div>
      </div>
    </Page>
  );
}

export default function NewSessionPage() {
  return (
    <Suspense fallback={<FormSkeleton fields={3} />}>
      <NewSessionForm />
    </Suspense>
  );
}
