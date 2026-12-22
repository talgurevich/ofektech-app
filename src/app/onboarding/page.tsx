"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Mic2,
  Users,
  Rocket,
  ArrowLeft,
  ArrowRight,
  ListTodo,
  BookOpen,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuietLoading } from "@/components/skeletons";
import { cn } from "@/lib/utils";
import { ProfileCompletionPrompt } from "@/components/profile-completion-prompt";

interface Step {
  title: string;
  description: string;
  icon: React.ReactNode;
  image?: string;
  bullets?: string[];
}

const CANDIDATE_STEPS: Step[] = [
  {
    title: "ברוכים הבאים ל-OfekTech",
    description:
      "הפורטל מלווה אותך לאורך כל התוכנית, ניהול משימות, בניית מצגת משקיעים, הרצאות ועוד. הכל במקום אחד.",
    icon: <Rocket className="size-7 text-brand-ink" />,
    image: "/logo.png",
  },
  {
    title: "משימות",
    description:
      "כאן תנהלו את המשימות שלכם לאורך התוכנית, הגדירו דדליינים, סמנו אחראי ועקבו אחרי ההתקדמות.",
    icon: <ListTodo className="size-7 text-brand-ink" />,
    image: "/screenshot-candidate.png",
    bullets: [
      "הוסיפו משימות בכל עת עם תאריך יעד ואחראי",
      "סמנו משימות כהושלמו",
      "צפו במשימות כרשימה או כציר זמן",
    ],
  },
  {
    title: "חוברת מיזם",
    description:
      "חוברת לבניית מצגת משקיעים, 13 פרקים שתמלאו לאורך התוכנית. כתבו את תוכן המיזם שלכם בכל פרק.",
    icon: <BookOpen className="size-7 text-brand-ink" />,
    image: "/screenshot-checkin.png",
    bullets: [
      "פרקים כמו: הבעיה, הפתרון, גודל השוק, מודל עסקי ועוד",
      "כתבו את התוכן שלכם בכל פרק, נשמר אוטומטית",
      "עקבו אחרי ההתקדמות בחוברת מהדשבורד",
    ],
  },
  {
    title: "הרצאות ומשוב",
    description:
      "כל ההרצאות, ההקלטות והמצגות במקום אחד. אחרי כל הרצאה תתבקשו למלא משוב קצר.",
    icon: <Mic2 className="size-7 text-brand-ink" />,
    image: "/screenshot-candidate.png",
    bullets: [
      "לוח הרצאות מלא עם תאריכים ומרצים",
      "קישורים להקלטות ומצגות אחרי כל הרצאה",
      "משוב קצר אחרי כל הרצאה",
      "כל משוב שניתן נגיש למנטור/ית שלך ולמנהלי התוכנית",
    ],
  },
];

const MENTOR_STEPS: Step[] = [
  {
    title: "תודה שהצטרפת כמנטור/ית",
    description:
      "הפורטל עוזר לך ללוות את היזמים שלך, לעקוב אחרי ההתקדמות שלהם, לראות את המשימות והמדריך שלהם, ולתת משוב מובנה.",
    icon: <Rocket className="size-7 text-brand-ink" />,
    image: "/logo.png",
  },
  {
    title: "החניכים שלך",
    description:
      "בדשבורד תראו את כל החניכים המשובצים אליכם עם סקירת התקדמות מלאה.",
    icon: <Users className="size-7 text-brand-ink" />,
    image: "/screenshot-mentor.png",
    bullets: [
      "צפייה במשימות של כל חניך/ה, מה פתוח ומה הושלם",
      "מעקב אחרי ההתקדמות בחוברת המיזם",
      "גישה לכל מה שהחניך/ה כתב/ה בפרקי החוברת",
    ],
  },
  {
    title: "משוב מובנה",
    description:
      "אחרי כל פגישה תתבקשו לדרג את היזם/ית ולכתוב משוב, כך אנחנו מוודאים שהליווי אפקטיבי.",
    icon: <Star className="size-7 text-brand-ink" />,
    image: "/screenshot-mentor.png",
    bullets: [
      "דירוג ב-5 קריטריונים: מיקוד, התקדמות, מוכנות, יוזמה, יישום",
      "משוב כתוב חופשי",
      "היסטוריית משובים לכל חניך/ה",
      "המשוב נגיש ליזם/ית ולמנהלי התוכנית, שקיפות מלאה",
    ],
  },
];

const VISITOR_STEPS: Step[] = [
  {
    title: "ברוכים הבאים ל-OfekTech",
    description: "הוזמנת לצפות בתוכן ההרצאות של התוכנית.",
    icon: <Rocket className="size-7 text-brand-ink" />,
    image: "/logo.png",
  },
  {
    title: "הרצאות ותוכן",
    description:
      "כאן תמצאו את כל ההרצאות, קישורים להקלטות ומצגות.",
    icon: <Mic2 className="size-7 text-brand-ink" />,
    image: "/screenshot-candidate.png",
    bullets: [
      "לוח הרצאות מלא עם תאריכים ומרצים",
      "קישורים להקלטות זום אחרי כל הרצאה",
      "קישורים למצגות",
    ],
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();
  const [step, setStep] = useState(0);
  const [role, setRole] = useState<"candidate" | "mentor" | "visitor">("candidate");
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, onboarding_completed")
        .eq("id", user.id)
        .single();

      if (!profile) {
        router.push("/login");
        return;
      }

      if (profile.onboarding_completed) {
        router.push("/");
        return;
      }

      setRole(profile.role as "candidate" | "mentor" | "visitor");
      setLoading(false);
    }
    load();
  }, [supabase, router]);

  async function completeOnboarding() {
    if (completing) return;
    setCompleting(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("profiles")
      .update({ onboarding_completed: true })
      .eq("id", user.id);

    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "onboarding", description: "אונבורדינג הושלם" }) });

    router.push("/");
    router.refresh();
  }

  if (loading) {
    return <QuietLoading />;
  }

  const steps =
    role === "mentor"
      ? MENTOR_STEPS
      : role === "visitor"
        ? VISITOR_STEPS
        : CANDIDATE_STEPS;
  const current = steps[step];
  const isLast = step === steps.length - 1;
  const isLogoStep = current.image === "/logo.png";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-5 py-10">
      <ProfileCompletionPrompt />
      <div className="w-full max-w-lg">
        <div className="mb-8 flex items-center justify-between gap-4">
          <p className="tabular text-sm text-muted-foreground">
            {step + 1} מתוך {steps.length}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={completeOnboarding}
            disabled={completing}
            className="-me-3 text-muted-foreground"
          >
            דילוג
          </Button>
        </div>

        <div key={step} className="animate-page-in">
          {current.image &&
            (isLogoStep ? (
              <img src={current.image} alt="" className="mb-8 h-14 object-contain" />
            ) : (
              <div className="mb-8 overflow-hidden rounded-2xl bg-well p-3">
                <img
                  src={current.image}
                  alt=""
                  className="max-h-48 w-full rounded-xl object-cover object-top"
                />
              </div>
            ))}

          <div className="mb-3">{current.icon}</div>
          <h1 className="text-3xl leading-tight font-bold text-foreground">
            {current.title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            {current.description}
          </p>

          {current.bullets && (
            <ul className="rows mt-6 border-y border-line">
              {current.bullets.map((b, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 py-3 text-sm text-foreground"
                >
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Progress dots */}
        <div className="mt-10 flex justify-center gap-2">
          {steps.map((_, i) => (
            <button
              key={i}
              onClick={() => setStep(i)}
              aria-label={`שלב ${i + 1}`}
              aria-current={i === step ? "step" : undefined}
              className={cn(
                "h-2 rounded-full transition-all",
                i === step ? "w-6 bg-brand" : "w-2 bg-gray-200 hover:bg-gray-300"
              )}
            />
          ))}
        </div>

        {/* Navigation */}
        <div className="mt-6 flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            onClick={() => setStep(step - 1)}
            disabled={step === 0}
          >
            <ArrowRight />
            הקודם
          </Button>

          {isLast ? (
            <Button
              variant="brand"
              size="lg"
              onClick={completeOnboarding}
              loading={completing}
            >
              בואו נתחיל
            </Button>
          ) : (
            <Button size="lg" onClick={() => setStep(step + 1)}>
              הבא
              <ArrowLeft />
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
