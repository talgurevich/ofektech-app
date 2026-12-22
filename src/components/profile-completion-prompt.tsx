"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { X, ChevronLeft } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

const HIDDEN_PATH_PREFIXES = [
  "/login",
  "/auth",
  "/not-registered",
  "/manual",
  "/profile",
  "/checkin",
];

const DISMISS_KEY = "profile-completion-dismissed";

type MissingItem = {
  label: string;
  href: string;
};

export function ProfileCompletionPrompt() {
  const supabase = createClient();
  const pathname = usePathname();
  const [missing, setMissing] = useState<MissingItem[] | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") setDismissed(true);
    } catch {
      /* ignore */
    }
  }, []);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setMissing([]);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, avatar_url, phone, bio, linkedin_url, venture_role, expertise")
      .eq("id", user.id)
      .single();

    if (!profile) {
      setMissing([]);
      return;
    }

    // Admins don't get prompted.
    if (profile.role === "admin") {
      setMissing([]);
      return;
    }

    const items: MissingItem[] = [];
    const missingField = (v: unknown) =>
      v == null || (typeof v === "string" && v.trim() === "");

    if (missingField(profile.avatar_url)) items.push({ label: "תמונת פרופיל", href: "/profile" });
    if (missingField(profile.phone)) items.push({ label: "מספר טלפון", href: "/profile" });
    if (missingField(profile.bio)) items.push({ label: "קצת עליך (ביוגרפיה)", href: "/profile" });
    if (missingField(profile.linkedin_url)) items.push({ label: "קישור ל-LinkedIn", href: "/profile" });

    if (profile.role === "candidate") {
      if (missingField(profile.venture_role)) items.push({ label: "התפקיד שלך במיזם", href: "/profile" });
      const { data: checkin } = await supabase
        .from("checkins")
        .select("id")
        .eq("candidate_id", user.id)
        .eq("type", "opening")
        .limit(1)
        .maybeSingle();
      if (!checkin) items.push({ label: "צ׳ק-אין פתיחה", href: "/checkin/opening" });
    }

    if (profile.role === "mentor") {
      if (missingField(profile.expertise)) items.push({ label: "תחום התמחות", href: "/profile" });
    }

    setMissing(items);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load, pathname]);

  const hidden = HIDDEN_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));

  if (hidden) return null;
  if (dismissed) return null;
  if (!missing || missing.length === 0) return null;

  function dismiss() {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-completion-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 md:items-center"
    >
      <div className="w-full max-w-md animate-page-in rounded-2xl bg-background p-6 shadow-lift">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2
              id="profile-completion-title"
              className="text-lg font-semibold text-foreground"
            >
              הפרופיל שלך עדיין לא מלא
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              כדי להפיק את המרב מהפורטל, נשמח שתשלים/י את הפריטים החסרים.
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

        <div className="rows mt-5 border-y border-line">
          {missing.map((item) => (
            <Link
              key={`${item.href}-${item.label}`}
              href={item.href}
              onClick={dismiss}
              className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted"
            >
              <span className="size-1.5 shrink-0 rounded-full bg-warning" />
              <span className="min-w-0 flex-1 text-sm text-foreground">
                {item.label}
              </span>
              <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-ink">
                השלמה
                <ChevronLeft className="size-4" />
              </span>
            </Link>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={dismiss}>
            מאוחר יותר
          </Button>
          <Link href="/profile" onClick={dismiss} className={buttonVariants()}>
            לפרופיל שלי
          </Link>
        </div>
      </div>
    </div>
  );
}
