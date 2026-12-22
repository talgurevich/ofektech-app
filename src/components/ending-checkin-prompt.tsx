"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { X, ClipboardCheck, ArrowLeft } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

const HIDDEN_PATH_PREFIXES = [
  "/login",
  "/auth",
  "/not-registered",
  "/manual",
  "/checkin",
];

export const ENDING_DISMISS_KEY = "ending-checkin-dismissed";

/**
 * Returns whether the ending (summary) questionnaire is still pending for the
 * current user: a candidate whose cohort has the questionnaire open (toggled
 * from /admin/cohorts near the end of the programme) and no `ending` checkin.
 */
export async function isEndingCheckinPending(
  supabase: ReturnType<typeof createClient>
): Promise<boolean> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, cohort_id, cohort:cohorts(ending_checkin_open)")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "candidate") return false;
  const cohort = profile.cohort as
    | { ending_checkin_open: boolean }
    | { ending_checkin_open: boolean }[]
    | null;
  const isOpen = Array.isArray(cohort)
    ? cohort[0]?.ending_checkin_open
    : cohort?.ending_checkin_open;
  if (!isOpen) return false;

  const { data: checkin } = await supabase
    .from("checkins")
    .select("id")
    .eq("candidate_id", user.id)
    .eq("type", "ending")
    .limit(1)
    .maybeSingle();

  return !checkin;
}

export function EndingCheckinPrompt() {
  const supabase = createClient();
  const pathname = usePathname();
  const [pending, setPending] = useState<boolean | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(ENDING_DISMISS_KEY) === "1") setDismissed(true);
    } catch {
      /* ignore */
    }
  }, []);

  const load = useCallback(async () => {
    setPending(await isEndingCheckinPending(supabase));
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load, pathname]);

  const hidden = HIDDEN_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));

  if (hidden) return null;
  if (dismissed) return null;
  if (!pending) return null;

  function dismiss() {
    setDismissed(true);
    try {
      sessionStorage.setItem(ENDING_DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ending-checkin-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-4 md:items-center"
    >
      <div className="w-full max-w-md animate-page-in rounded-2xl bg-background p-6 shadow-lift">
        <div className="flex items-start gap-3">
          <ClipboardCheck className="mt-0.5 size-5 shrink-0 text-brand-ink" />
          <div className="min-w-0 flex-1">
            <h2
              id="ending-checkin-title"
              className="text-lg font-semibold text-foreground"
            >
              שאלון סיכום התוכנית
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              לקראת סיום המחזור, נשמח לשמוע איפה המיזם שלכם עומד היום.
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={dismiss}
            aria-label="סגירה"
            className="-me-2 -mt-1 text-muted-foreground"
          >
            <X />
          </Button>
        </div>

        <p className="mt-4 border-t border-line pt-4 text-sm text-muted-foreground">
          4 שאלות קצרות על המוצר, הלקוחות, הפיילוט והצעת הערך. לוקח כדקה.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={dismiss}>
            מאוחר יותר
          </Button>
          <Link
            href="/checkin/ending"
            onClick={dismiss}
            className={buttonVariants()}
          >
            למלא את השאלון
            <ArrowLeft className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
