"use client";

import { createClient } from "@/lib/supabase/client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { X, Lightbulb, Users, Eye, BookOpen, ArrowUpLeft, Mail } from "lucide-react";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Rows, Row } from "@/components/ui/page";
import { DevActivityFeed } from "@/components/dev-activity-feed";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [magicEmail, setMagicEmail] = useState("");
  const [magicSent, setMagicSent] = useState(false);
  useRouter();
  const supabase = createClient();

  async function handleGoogleLogin() {
    setLoading(true);
    setError("");

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });

    if (error) {
      setError("שגיאה בהתחברות עם Google");
      fetch("/api/login-event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "error",
          description: "שגיאה בהתחברות עם Google",
        }),
      });
      setLoading(false);
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!magicEmail.trim()) return;
    setLoading(true);
    setError("");
    setMagicSent(false);

    let exists = false;
    try {
      const checkRes = await fetch("/api/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: magicEmail.trim() }),
      });
      if (checkRes.ok) {
        const data = await checkRes.json();
        exists = data.exists;
      }
    } catch {
      // fail closed
    }

    if (!exists) {
      setError(
        "אימייל זה אינו רשום במערכת. לשאלות ניתן לפנות ל-ofektech.innovation@gmail.com"
      );
      fetch("/api/login-event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "error",
          email: magicEmail.trim(),
          description: `ניסיון כניסה עם אימייל לא רשום: ${magicEmail.trim()}`,
        }),
      });
      setLoading(false);
      return;
    }

    const { error } = await supabase.auth.signInWithOtp({
      email: magicEmail.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });

    if (error) {
      setError("שגיאה בשליחת הקישור. ודא/י שהאימייל נכון.");
      fetch("/api/login-event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "error",
          email: magicEmail.trim(),
          description: `שגיאה בשליחת קישור קסם: ${magicEmail.trim()}`,
        }),
      });
      setLoading(false);
      return;
    }

    setMagicSent(true);
    setLoading(false);
  }

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <main>
        {/* Sign-in: the form on one side, the horizon on the other. */}
        <section id="top" className="lg:grid lg:min-h-svh lg:grid-cols-2">
          <div className="flex flex-col px-5 pt-6 pb-10 md:px-10 lg:pb-8">
            <header>
              <img src="/logo.png" alt="OfekTech" className="h-8 w-auto" />
            </header>

            <div className="flex flex-1 items-center justify-center py-12 lg:py-8">
              <div id="login" className="w-full max-w-sm animate-page-in scroll-mt-24">
                <LoginForm
                  error={error}
                  loading={loading}
                  magicEmail={magicEmail}
                  setMagicEmail={setMagicEmail}
                  magicSent={magicSent}
                  handleGoogleLogin={handleGoogleLogin}
                  handleMagicLink={handleMagicLink}
                  onReset={() => {
                    setMagicSent(false);
                    setMagicEmail("");
                  }}
                />
              </div>
            </div>

            <p className="hidden text-sm text-muted-foreground lg:block">
              <a
                href="#about"
                className="underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                מה יש בפורטל
              </a>
            </p>
          </div>

          <div className="p-3 lg:order-first lg:p-4">
            <HorizonPanel />
          </div>
        </section>

        {/* Roles */}
        <section id="about" className="mx-auto max-w-6xl scroll-mt-8 px-5 pt-16 md:px-10 lg:pt-24">
          <h2 className="text-2xl font-semibold text-foreground">למי הפורטל מיועד</h2>
          <p className="mt-2 max-w-prose text-muted-foreground">
            לכל תפקיד בתוכנית יש מסך ייעודי עם הכלים הנכונים.
          </p>
          <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-3">
            <RoleColumn
              icon={Lightbulb}
              title="יזמים"
              intro="הפורטל האישי שלכם לאורך כל התוכנית."
              bullets={[
                "טבלת עבודה משותפת למיזם",
                "חוברת מיזם לכל פרק",
                "מפגשי מנטורינג ומשוב מובנה",
                "דירוג הרצאות התוכנית",
              ]}
            />
            <RoleColumn
              icon={Users}
              title="מנטורים"
              intro="הכלי שלכם ללוות את היזמים בצורה הטובה ביותר."
              bullets={[
                "לתעד פגישות מנטורינג",
                "לעקוב אחרי ההתקדמות של היזמים",
                "לראות פעילות אחרונה של המיזם",
                "לתת משוב מובנה עם דירוגים",
              ]}
            />
            <RoleColumn
              icon={Eye}
              title="חברי קהילה"
              intro="גישה לתוכן ההרצאות של התוכנית."
              bullets={[
                "לוח ההרצאות המלא",
                "הקלטות הזום של ההרצאות",
                "מצגות וחומרי הלימוד",
              ]}
            />
          </div>
        </section>

        {/* Manuals */}
        <section className="mx-auto max-w-6xl px-5 pt-16 md:px-10 lg:pt-24">
          <h2 className="text-2xl font-semibold text-foreground">מדריכי שימוש</h2>
          <p className="mt-2 max-w-prose text-muted-foreground">
            הסבר קצר על איך להתחבר לפורטל, ליזמים ולמנטורים.
          </p>
          <Rows className="mt-6 max-w-2xl">
            <ManualRow
              href="/manual/entrepreneur"
              title="מדריך ליזמים"
              desc="איך להתחבר לפורטל כיזם/ת"
            />
            <ManualRow
              href="/manual/mentor"
              title="מדריך למנטורים"
              desc="איך להתחבר לפורטל כמנטור/ית"
            />
          </Rows>
        </section>

        {/* Screenshots */}
        <section className="mx-auto max-w-6xl px-5 pt-16 pb-20 md:px-10 lg:pt-24">
          <h2 className="text-2xl font-semibold text-foreground">הצצה לפורטל</h2>
          <p className="mt-2 max-w-prose text-muted-foreground">
            יזמים מתעדים את ההתקדמות בטבלת העבודה, מדרגים הרצאות ומקבלים משוב
            ממנטורים. מנטורים מתעדים פגישות, עוקבים אחרי ההתקדמות ונותנים משוב
            מובנה. הכל במקום אחד, פשוט ונגיש.
          </p>

          <div className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-3">
            <Shot
              src="/screenshot-candidate.png"
              title="דשבורד יזמים"
              desc="לוח הרצאות, פגישות מנטורינג ומעקב התקדמות"
              onOpen={setLightbox}
            />
            <Shot
              src="/screenshot-checkin.png"
              title="טבלת עבודה"
              desc="משימות, סיכומי פגישות ופעילות שוטפת"
              onOpen={setLightbox}
            />
            <Shot
              src="/screenshot-mentor.png"
              title="דשבורד מנטורים"
              desc="ניהול פגישות, מעקב אחרי יזמים ומתן משוב"
              onOpen={setLightbox}
            />
          </div>

          {/* Live GitHub dev feed */}
          <div className="mt-16 max-w-3xl">
            <DevActivityFeed />
          </div>
        </section>
      </main>

      <Footer />

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-deep/85 p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            onClick={() => setLightbox(null)}
            aria-label="סגירה"
            className="absolute end-4 top-4 rounded-full p-2 text-white/70 transition-colors hover:text-white"
          >
            <X className="size-6" />
          </button>
          <img
            src={lightbox}
            alt=""
            className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain shadow-lift"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

/** The navy side of the sign-in screen: the message, sitting on the horizon. */
function HorizonPanel() {
  return (
    <div className="on-ink relative flex min-h-[24rem] flex-col justify-end overflow-hidden rounded-[2rem] bg-ink px-7 pt-14 pb-9 text-white lg:h-full lg:px-12 lg:pb-14">
      <h1 className="relative z-10 max-w-xl text-4xl leading-[1.12] font-bold md:text-5xl xl:text-6xl">
        המסע שלך ליזמות, חדשנות וטכנולוגיה מתחיל כאן.
      </h1>

      {/* The horizon: a hairline, lit up to the point where first light breaks. */}
      <div aria-hidden className="relative -mx-7 mt-9 lg:-mx-12 lg:mt-12">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 overflow-hidden">
          <div className="absolute start-[38%] bottom-0 size-[26rem] translate-x-1/2 translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--brand)_32%,transparent),transparent)]" />
        </div>
        <div className="h-px bg-white/20" />
        <div className="absolute start-0 bottom-0 h-0.5 w-[38%] origin-right translate-y-1/2 animate-horizon bg-brand" />
        <span className="absolute start-[38%] bottom-0 block size-3 translate-x-1/2 translate-y-1/2 rounded-full bg-white ring-4 ring-brand/40" />
      </div>

      <p className="relative mt-7 max-w-md text-base leading-relaxed text-white/75 md:text-lg">
        פלטפורמה אחת שמלווה את משתתפי התוכנית לאורך כל המסע: טבלת עבודה, מדריך
        מובנה, מנטורינג ומעקב יעדים.
      </p>
    </div>
  );
}

function RoleColumn({
  icon: Icon,
  title,
  intro,
  bullets,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  intro: string;
  bullets: string[];
}) {
  return (
    <div className="border-t border-line pt-5">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
        <Icon className="size-5 text-brand-ink" />
        {title}
      </h3>
      <p className="mt-2 text-muted-foreground">{intro}</p>
      <ul className="mt-4 space-y-2 text-sm text-foreground">
        {bullets.map((b) => (
          <li key={b} className="flex items-start gap-2.5">
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ManualRow({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="group block">
      <Row interactive>
        <BookOpen className="size-5 shrink-0 text-gray-400" />
        <div className="min-w-0 flex-1">
          <p className="font-medium text-foreground">{title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>
        </div>
        <ArrowUpLeft className="size-4 shrink-0 text-gray-400 transition-colors group-hover:text-foreground" />
      </Row>
    </a>
  );
}

function Shot({
  src,
  title,
  desc,
  onOpen,
}: {
  src: string;
  title: string;
  desc: string;
  onOpen: (src: string) => void;
}) {
  return (
    <figure>
      <button
        type="button"
        onClick={() => onOpen(src)}
        aria-label={`הגדלת התמונה: ${title}`}
        className="block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-2xl border border-line bg-well transition-colors hover:border-ink/30"
      >
        <img
          src={src}
          alt={title}
          loading="lazy"
          className="size-full object-cover object-top"
        />
      </button>
      <figcaption className="mt-3">
        <p className="font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>
      </figcaption>
    </figure>
  );
}

function LoginForm({
  error,
  loading,
  magicEmail,
  setMagicEmail,
  magicSent,
  handleGoogleLogin,
  handleMagicLink,
  onReset,
}: {
  error: string;
  loading: boolean;
  magicEmail: string;
  setMagicEmail: (v: string) => void;
  magicSent: boolean;
  handleGoogleLogin: () => void;
  handleMagicLink: (e: React.FormEvent) => void;
  onReset: () => void;
}) {
  return (
    <div>
      <h2 className="text-2xl font-semibold text-foreground">כניסה לפורטל</h2>
      <p className="mt-2 text-muted-foreground">
        הכניסה פתוחה למשתמשים שהוזמנו על ידי צוות התוכנית.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={handleGoogleLogin}
        disabled={loading}
        className="mt-8 w-full gap-3"
      >
        <svg className="size-5" viewBox="0 0 24 24" aria-hidden>
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        כניסה עם Google
      </Button>

      <div className="my-7 flex items-center gap-4 text-sm text-gray-400">
        <span className="h-px flex-1 bg-line" />
        או
        <span className="h-px flex-1 bg-line" />
      </div>

      {magicSent ? (
        <div role="status">
          <p className="flex items-center gap-2 font-medium text-foreground">
            <Mail className="size-5 text-brand-ink" />
            קישור נשלח
          </p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            בדקו את תיבת הדואר ב-<span dir="ltr">{magicEmail}</span>
          </p>
          <Button type="button" variant="link" onClick={onReset} className="mt-4">
            שלח שוב
          </Button>
        </div>
      ) : (
        <form onSubmit={handleMagicLink} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="magic-email">כניסה עם קישור לאימייל</Label>
            <Input
              id="magic-email"
              type="email"
              value={magicEmail}
              onChange={(e) => setMagicEmail(e.target.value)}
              placeholder="האימייל שלך"
              autoComplete="email"
              required
              dir="ltr"
              className="h-12 placeholder:text-end"
            />
          </div>
          <Button
            type="submit"
            size="lg"
            loading={loading}
            disabled={!magicEmail.trim()}
            className="w-full"
          >
            {loading ? "שולח..." : "שלח לי קישור להתחברות"}
          </Button>
        </form>
      )}
    </div>
  );
}
