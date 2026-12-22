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
import { PROTOTYPE_OPTIONS, PILOT_OPTIONS, CLARITY_OPTIONS } from "@/lib/ending-checkin";

const STEPS = [
  { id: "product", title: "המוצר והלקוחות" },
  { id: "validation", title: "פיילוט ובידול" },
];

export default function EndingCheckinPage() {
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
    has_prototype: "",
    customers_spoken: "",
    pilot_status: "",
    value_prop_clarity: "",
    team_notes: "",
  });

  function updateField(name: string, value: string) {
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  const step0Valid = formData.has_prototype !== "" && formData.customers_spoken.trim() !== "";
  const step1Valid = formData.pilot_status !== "" && formData.value_prop_clarity !== "";

  async function handleSubmit() {
    if (!step1Valid) {
      setError("נא לענות על כל השאלות לפני השליחה.");
      return;
    }
    setLoading(true);
    setError("");

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const today = new Date().toISOString().split("T")[0];
    const customers = parseInt(formData.customers_spoken, 10);

    const { error: err } = await supabase.from("checkins").upsert(
      {
        candidate_id: user.id,
        type: "ending" as const,
        period_start: today,
        has_prototype: formData.has_prototype || null,
        customers_spoken: Number.isFinite(customers) ? Math.max(0, customers) : null,
        pilot_status: formData.pilot_status || null,
        value_prop_clarity: Number(formData.value_prop_clarity) || null,
        team_notes: formData.team_notes || null,
      },
      { onConflict: "candidate_id,type,period_start" }
    );

    if (err) {
      setError("שגיאה בשמירה. נסה שוב.");
      toast.error("שמירת השאלון נכשלה");
      fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "error", description: "שגיאה בשמירת שאלון סיכום" }) });
      setLoading(false);
      return;
    }

    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "checkin", description: "שאלון סיכום הוגש" }) });

    try {
      sessionStorage.removeItem("ending-checkin-dismissed");
    } catch {
      /* ignore */
    }

    toast.success("השאלון נשלח");
    router.push("/");
    router.refresh();
  }

  const isLast = step === STEPS.length - 1;

  return (
    <Page width="narrow">
      <PageHeader
        title="שאלון סיכום"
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

      {/* Step 0: Product + customers */}
      {step === 0 && (
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-foreground">
            איפה המיזם עומד היום?
          </h2>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-foreground">
              האם יש לכם כיום מוצר או אב-טיפוס שניתן להציג או לבדוק?
            </legend>
            <div className="flex flex-wrap gap-2">
              {PROTOTYPE_OPTIONS.map((opt) => (
                <Choice
                  key={opt.value}
                  selected={formData.has_prototype === opt.value}
                  onClick={() => updateField("has_prototype", opt.value)}
                >
                  {opt.label}
                </Choice>
              ))}
            </div>
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="customers_spoken">
              עם כמה לקוחות / משתמשים פוטנציאליים שוחחתם בסך הכל עד כה?
            </Label>
            <Input
              id="customers_spoken"
              type="number"
              inputMode="numeric"
              min={0}
              value={formData.customers_spoken}
              onChange={(e) => updateField("customers_spoken", e.target.value)}
              placeholder="מספר משוער, למשל 12"
            />
          </div>
        </div>
      )}

      {/* Step 1: Pilot + value proposition */}
      {step === 1 && (
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-foreground">ולידציה ובידול</h2>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-foreground">
              האם הגעתם לבדיקה או פיילוט בשטח מול משתמשים אמיתיים?
            </legend>
            <div className="flex flex-wrap gap-2">
              {PILOT_OPTIONS.map((opt) => (
                <Choice
                  key={opt.value}
                  selected={formData.pilot_status === opt.value}
                  onClick={() => updateField("pilot_status", opt.value)}
                >
                  {opt.label}
                </Choice>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-foreground">
              עד כמה הצעת הערך (Value Proposition) והבידול שלכם מהמתחרים ברורים לכם כיום?
            </legend>
            <div className="flex flex-wrap gap-2">
              {CLARITY_OPTIONS.map((opt) => (
                <Choice
                  key={opt.v}
                  selected={formData.value_prop_clarity === opt.v}
                  onClick={() => updateField("value_prop_clarity", opt.v)}
                >
                  {opt.label}
                </Choice>
              ))}
            </div>
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="team_notes">
              משהו נוסף שתרצו לשתף עם הצוות? (אופציונלי)
            </Label>
            <Textarea
              id="team_notes"
              value={formData.team_notes}
              onChange={(e) => updateField("team_notes", e.target.value)}
              rows={2}
              placeholder="תובנות, בקשות, מה הלאה..."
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
            שליחת השאלון
          </Button>
        ) : (
          <Button
            onClick={() => {
              if (!step0Valid) {
                setError("נא לענות על שתי השאלות לפני שממשיכים.");
                return;
              }
              setError("");
              setStep(step + 1);
            }}
          >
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
