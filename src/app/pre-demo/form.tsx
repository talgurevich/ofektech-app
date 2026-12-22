"use client";

import { useMemo, useState } from "react";
import { Star, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Rows, Section } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import {
  PRE_DEMO_AXES,
  PRE_DEMO_ROLE_OPTIONS,
  PRE_DEMO_TOPIC_KEYS,
  type PreDemoTopicKey,
} from "@/lib/pre-demo-topics";
import type { VentureWithMembers } from "./page";

type Ratings = Record<PreDemoTopicKey, number>;

const EMPTY_RATINGS = Object.fromEntries(
  PRE_DEMO_TOPIC_KEYS.map((k) => [k, 0])
) as Ratings;

// Native selects open the phone's own picker, which is what a judge wants mid-pitch.
const SELECT_CLASS =
  "h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base transition-colors outline-none hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40";

export function PreDemoFeedbackForm({
  ventures,
}: {
  ventures: VentureWithMembers[];
}) {
  const [ventureId, setVentureId] = useState("");
  const [reviewerName, setReviewerName] = useState("");
  const [reviewerRole, setReviewerRole] = useState("");
  const [ratings, setRatings] = useState<Ratings>(EMPTY_RATINGS);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const canSubmit = useMemo(() => {
    if (!ventureId) return false;
    if (!reviewerName.trim()) return false;
    if (PRE_DEMO_TOPIC_KEYS.some((k) => ratings[k] < 1)) return false;
    return true;
  }, [ventureId, reviewerName, ratings]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/pre-demo-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venture_id: ventureId,
          reviewer_name: reviewerName.trim(),
          reviewer_role: reviewerRole || null,
          ratings,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || "שליחת המשוב נכשלה");
      }
      setSubmitted(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "שגיאה";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  function resetForAnother() {
    setSubmitted(false);
    setVentureId("");
    setRatings(EMPTY_RATINGS);
    // keep reviewerName + role so back-to-back submissions are faster
  }

  if (submitted) {
    return (
      <div role="status" className="border-t border-line pt-8">
        <Check className="size-8 text-brand-ink" />
        <h2 className="mt-3 text-xl font-semibold text-foreground">
          המשוב נשלח בהצלחה
        </h2>
        <p className="mt-1 text-muted-foreground">
          תודה. המשוב שלך יופיע לצוות OfekTech.
        </p>
        <Button type="button" onClick={resetForAnother} className="mt-6">
          שליחת משוב למיזם נוסף
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="venture">
            מיזם <span className="text-destructive">*</span>
          </Label>
          <select
            id="venture"
            value={ventureId}
            onChange={(e) => setVentureId(e.target.value)}
            className={SELECT_CLASS}
            required
          >
            <option value="">— בחר מיזם —</option>
            {ventures.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
                {v.members.length > 0 ? ` — ${v.members.join(", ")}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 sm:gap-4">
          <div className="space-y-2">
            <Label htmlFor="reviewer_name">
              שמך <span className="text-destructive">*</span>
            </Label>
            <Input
              id="reviewer_name"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              placeholder="שם מלא"
              className="h-12"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="reviewer_role">תפקיד</Label>
            <select
              id="reviewer_role"
              value={reviewerRole}
              onChange={(e) => setReviewerRole(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">— בחר תפקיד (אופציונלי) —</option>
              {PRE_DEMO_ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {PRE_DEMO_AXES.map((axis) => (
        <Section key={axis.key} title={axis.title}>
          <Rows>
            {axis.topics.map((topic) => (
              <div
                key={topic.key}
                className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <h3 className="font-medium text-foreground">
                    {topic.label} <span className="text-destructive">*</span>
                  </h3>
                  {topic.hint ? (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {topic.hint}
                    </p>
                  ) : null}
                </div>
                <StarRow
                  label={topic.label}
                  value={ratings[topic.key]}
                  onChange={(v) =>
                    setRatings((prev) => ({ ...prev, [topic.key]: v }))
                  }
                />
              </div>
            ))}
          </Rows>
        </Section>
      ))}

      {error ? (
        <p role="alert" className="mt-8 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="mt-8 flex justify-end">
        <Button
          type="submit"
          variant="brand"
          size="lg"
          loading={submitting}
          disabled={!canSubmit}
          className="w-full sm:w-auto sm:min-w-40"
        >
          {submitting ? "שולח..." : "שלח משוב"}
        </Button>
      </div>
    </form>
  );
}

function StarRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const [hover, setHover] = useState(0);
  return (
    <div
      className="-ms-1.5 flex shrink-0 items-center"
      onMouseLeave={() => setHover(0)}
      role="radiogroup"
      aria-label={label}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const active = (hover || value) >= n;
        return (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            className="flex size-12 items-center justify-center rounded-full transition-transform active:scale-90"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} כוכבים`}
          >
            <Star
              className={cn(
                "size-8 transition-colors",
                active
                  ? "fill-warning text-warning"
                  : "fill-transparent text-gray-300"
              )}
            />
          </button>
        );
      })}
      <span className="tabular ms-2 w-10 text-sm text-muted-foreground">
        {value > 0 ? `${value} / 5` : ""}
      </span>
    </div>
  );
}
