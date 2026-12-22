"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Page, PageHeader } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: "venture", title: "המיזם שלך" },
  { id: "expectations", title: "ציפיות ויעדים" },
  { id: "mood", title: "מצב רוח" },
];

const STAGE_OPTIONS = [
  { value: "idea", label: "רעיון בלבד" },
  { value: "research", label: "מחקר ראשוני" },
  { value: "mvp", label: "יש MVP" },
  { value: "customers", label: "יש לקוחות" },
  { value: "other", label: "אחר" },
];

const OUTCOME_OPTIONS = [
  { value: "clarity", label: "בהירות לגבי המיזם" },
  { value: "networking", label: "קשרים ונטוורקינג" },
  { value: "tech_knowledge", label: "ידע טכנולוגי" },
  { value: "mentor", label: "מנטור שמלווה" },
  { value: "confidence", label: "ביטחון עצמי" },
  { value: "business_tools", label: "כלים עסקיים" },
];

const MOOD_OPTIONS = [
  { v: "1", label: "לחוץ/ה" },
  { v: "2", label: "קצת מתוח/ה" },
  { v: "3", label: "ניטרלי" },
  { v: "4", label: "אופטימי/ת" },
  { v: "5", label: "נלהב/ת" },
];

export default function OpeningCheckinPage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);

  // Guard: only candidates
  useEffect(() => {
    async function checkRole() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
      if (data?.role !== "candidate") router.push("/");
    }
    checkRole();
  }, [supabase, router]);

  const [formData, setFormData] = useState({
    venture_name: "",
    venture_stage: "",
    expectations: "",
    most_important_outcome: [] as string[],
    main_goal_3m: "",
    mood: "",
    concerns: "",
    team_notes: "",
  });

  function updateField(name: string, value: string) {
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function toggleOutcome(value: string) {
    setFormData((prev) => {
      const current = prev.most_important_outcome;
      if (current.includes(value)) {
        return { ...prev, most_important_outcome: current.filter((v) => v !== value) };
      }
      return { ...prev, most_important_outcome: [...current, value] };
    });
  }

  async function handleSubmit() {
    setLoading(true);
    setError("");

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const today = new Date().toISOString().split("T")[0];

    const { error: err } = await supabase.from("checkins").upsert(
      {
        candidate_id: user.id,
        type: "opening" as const,
        period_start: today,
        venture_name: formData.venture_name || null,
        venture_stage: formData.venture_stage || null,
        expectations: formData.expectations || null,
        most_important_outcome: formData.most_important_outcome.join(",") || null,
        main_goal_3m: formData.main_goal_3m || null,
        mood: Number(formData.mood) || null,
        concerns: formData.concerns || null,
        team_notes: formData.team_notes || null,
      },
      { onConflict: "candidate_id,type,period_start" }
    );

    if (err) {
      setError("שגיאה בשמירה. נסה שוב.");
      toast.error("שמירת הצ׳ק-אין נכשלה");
      fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "error", description: "שגיאה בשמירת שאלון פתיחה" }) });
      setLoading(false);
      return;
    }

    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "checkin", description: "שאלון פתיחה הוגש" }) });

    toast.success("הצ׳ק-אין נשלח");
    router.push("/");
    router.refresh();
  }

  const isLast = step === STEPS.length - 1;

  return (
    <Page width="narrow">
      <PageHeader
        title="צ׳ק-אין פתיחה"
        description={`${STEPS[step].title}, שלב ${step + 1} מתוך ${STEPS.length}`}
      >
        <div className="flex gap-1.5">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              onClick={() => setStep(i)}
              aria-label={s.title}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors",
                i <= step ? "bg-brand" : "bg-muted"
              )}
            />
          ))}
        </div>
      </PageHeader>

      {error && (
        <p
          role="alert"
          className="mb-6 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      {/* Step 0: Venture */}
      {step === 0 && (
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-foreground">
            ספרו לנו על המיזם שלכם
          </h2>
          <div className="space-y-2">
            <Label htmlFor="venture_name">מה שם המיזם / הרעיון שלך?</Label>
            <Input
              id="venture_name"
              type="text"
              value={formData.venture_name}
              onChange={(e) => updateField("venture_name", e.target.value)}
              placeholder="שם המיזם או תיאור קצר של הרעיון"
            />
          </div>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-foreground">
              באיזה שלב המיזם נמצא?
            </legend>
            <div className="flex flex-wrap gap-2">
              {STAGE_OPTIONS.map((opt) => (
                <Choice
                  key={opt.value}
                  selected={formData.venture_stage === opt.value}
                  onClick={() => updateField("venture_stage", opt.value)}
                >
                  {opt.label}
                </Choice>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      {/* Step 1: Expectations */}
      {step === 1 && (
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-foreground">ציפיות ויעדים</h2>
          <div className="space-y-2">
            <Label htmlFor="expectations">מה הציפיות שלך מהתוכנית?</Label>
            <Textarea
              id="expectations"
              value={formData.expectations}
              onChange={(e) => updateField("expectations", e.target.value)}
              rows={3}
              placeholder="מה את/ה מצפה לקבל מהתוכנית?"
            />
          </div>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-foreground">
              מה הדבר הכי חשוב שתרצה/י לצאת איתו? (בחירה מרובה)
            </legend>
            <div className="flex flex-wrap gap-2">
              {OUTCOME_OPTIONS.map((opt) => (
                <Choice
                  key={opt.value}
                  selected={formData.most_important_outcome.includes(opt.value)}
                  onClick={() => toggleOutcome(opt.value)}
                >
                  {opt.label}
                </Choice>
              ))}
            </div>
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="main_goal_3m">
              מה היעד המרכזי שלך ל-3 החודשים הקרובים?
            </Label>
            <Textarea
              id="main_goal_3m"
              value={formData.main_goal_3m}
              onChange={(e) => updateField("main_goal_3m", e.target.value)}
              rows={2}
              placeholder="מה תרצה/י להשיג עד סוף התוכנית?"
            />
          </div>
        </div>
      )}

      {/* Step 2: Mood */}
      {step === 2 && (
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-foreground">
            איך את/ה מרגיש/ה?
          </h2>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-foreground">
              איך את/ה מרגיש/ה לקראת תחילת התוכנית?
            </legend>
            <div className="flex flex-wrap gap-2">
              {MOOD_OPTIONS.map((opt) => (
                <Choice
                  key={opt.v}
                  selected={formData.mood === opt.v}
                  onClick={() => updateField("mood", opt.v)}
                >
                  {opt.label}
                </Choice>
              ))}
            </div>
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="concerns">יש משהו שמדאיג אותך? (אופציונלי)</Label>
            <Textarea
              id="concerns"
              value={formData.concerns}
              onChange={(e) => updateField("concerns", e.target.value)}
              rows={2}
              placeholder="חששות, שאלות, אי-ודאויות..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="team_notes">
              מה תרצה/י שהצוות ידע עליך? (אופציונלי)
            </Label>
            <Textarea
              id="team_notes"
              value={formData.team_notes}
              onChange={(e) => updateField("team_notes", e.target.value)}
              rows={2}
              placeholder="משהו שחשוב לך שנדע..."
            />
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="mt-10 flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          onClick={() => (step > 0 ? setStep(step - 1) : router.push("/"))}
        >
          <ArrowRight />
          {step === 0 ? "חזרה" : "הקודם"}
        </Button>

        {isLast ? (
          <Button variant="brand" onClick={handleSubmit} loading={loading}>
            שליחת הצ׳ק-אין
          </Button>
        ) : (
          <Button onClick={() => setStep(step + 1)}>
            הבא
            <ArrowLeft />
          </Button>
        )}
      </div>
    </Page>
  );
}

function Choice({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-10 items-center rounded-full px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring",
        selected
          ? "bg-primary text-primary-foreground"
          : "bg-well text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}
