"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Star, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Rows, Section } from "@/components/ui/page";
import { cn } from "@/lib/utils";
import {
  DEMO_DAY_AXES,
  DEMO_DAY_TOPIC_KEYS,
  judgeNameKey,
  type DemoDayTopicKey,
} from "@/lib/demo-day-topics";
import type { JudgeVenture } from "./page";

type Ratings = Record<DemoDayTopicKey, number>;

const EMPTY_RATINGS = Object.fromEntries(
  DEMO_DAY_TOPIC_KEYS.map((k) => [k, 0])
) as Ratings;

const NAME_STORAGE_KEY = "ofektech.demoDayJudge.name";
const SCORES_STORAGE_PREFIX = "ofektech.demoDayJudge.scores.";

// A judge scores ~20 ventures in one evening from one phone, so their own
// submissions are remembered locally. Deliberately NOT fetched from the server:
// a public "what did judge X submit" endpoint would leak the results to anyone
// who can guess a judge's name, which is exactly what this feature must not do.
type SubmittedMap = Record<string, Ratings>;

function readSubmitted(nameKey: string): SubmittedMap {
  if (!nameKey) return {};
  try {
    const raw = localStorage.getItem(SCORES_STORAGE_PREFIX + nameKey);
    return raw ? (JSON.parse(raw) as SubmittedMap) : {};
  } catch {
    return {};
  }
}

function writeSubmitted(nameKey: string, map: SubmittedMap) {
  if (!nameKey) return;
  try {
    localStorage.setItem(SCORES_STORAGE_PREFIX + nameKey, JSON.stringify(map));
  } catch {
    // storage full or blocked — the score is already saved server-side
  }
}

// Native selects open the phone's own picker, which is what a judge wants mid-pitch.
const SELECT_CLASS =
  "h-12 w-full rounded-xl border border-input bg-background px-3.5 text-base transition-colors outline-none hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40";

export function DemoDayJudgeForm({ ventures }: { ventures: JudgeVenture[] }) {
  const [ventureId, setVentureId] = useState("");
  const [judgeName, setJudgeName] = useState("");
  const [ratings, setRatings] = useState<Ratings>(EMPTY_RATINGS);
  const [submitted, setSubmitted] = useState<SubmittedMap>({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [justSaved, setJustSaved] = useState<string | null>(null);

  const nameKey = useMemo(() => judgeNameKey(judgeName), [judgeName]);

  // Restore the judge's name on load (they type it once per device).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(NAME_STORAGE_KEY);
      if (saved) setJudgeName(saved);
    } catch {
      // ignore
    }
  }, []);

  // Whenever the name changes, load that judge's previously submitted scores.
  useEffect(() => {
    setSubmitted(readSubmitted(nameKey));
  }, [nameKey]);

  const handleNameChange = useCallback((value: string) => {
    setJudgeName(value);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, value);
    } catch {
      // ignore
    }
  }, []);

  // Selecting an already-scored venture loads that scorecard for editing.
  const handleVentureChange = useCallback(
    (id: string) => {
      setVentureId(id);
      setJustSaved(null);
      setError("");
      const existing = id ? submitted[id] : undefined;
      setRatings(existing ? { ...EMPTY_RATINGS, ...existing } : EMPTY_RATINGS);
    },
    [submitted]
  );

  const isEditing = Boolean(ventureId && submitted[ventureId]);

  const canSubmit = useMemo(() => {
    if (!ventureId) return false;
    if (judgeName.trim().length < 2) return false;
    if (DEMO_DAY_TOPIC_KEYS.some((k) => ratings[k] < 1)) return false;
    return true;
  }, [ventureId, judgeName, ratings]);

  const doneCount = Object.keys(submitted).length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError("");
    setJustSaved(null);

    const name = judgeName.trim().replace(/\s+/g, " ");
    const savedVentureId = ventureId;

    try {
      const res = await fetch("/api/demo-day-judges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venture_id: savedVentureId,
          judge_name: name,
          ratings,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || "שליחת הדירוג נכשלה");
      }

      const next = { ...submitted, [savedVentureId]: { ...ratings } };
      setSubmitted(next);
      writeSubmitted(judgeNameKey(name), next);

      const ventureName =
        ventures.find((v) => v.id === savedVentureId)?.name ?? "";
      setJustSaved(ventureName);
      toast.success(`הדירוג ל${ventureName} נשמר`);

      // Ready for the next pitch: keep the name, clear the venture and stars.
      setVentureId("");
      setRatings(EMPTY_RATINGS);
    } catch (err) {
      const message = err instanceof Error ? err.message : "שגיאה";
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {justSaved ? (
        <div
          role="status"
          className="mb-8 flex items-center gap-3 rounded-2xl bg-brand/10 px-4 py-3"
        >
          <Check className="size-5 shrink-0 text-brand-ink" />
          <p className="text-sm text-foreground">
            הדירוג ל<span className="font-semibold">{justSaved}</span> נשמר.
            בחרו את המיזם הבא.
          </p>
        </div>
      ) : null}

      <div className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="judge_name">
            שמך <span className="text-destructive">*</span>
          </Label>
          <Input
            id="judge_name"
            value={judgeName}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="שם מלא"
            autoComplete="name"
            className="h-12"
            required
          />
          <p className="text-sm text-muted-foreground">
            הזינו את אותו שם בדיוק בכל המיזמים שתדרגו.
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <Label htmlFor="venture">
              מיזם <span className="text-destructive">*</span>
            </Label>
            {doneCount > 0 ? (
              <span className="tabular text-sm text-muted-foreground">
                דירגתם {doneCount} מתוך {ventures.length}
              </span>
            ) : null}
          </div>
          <select
            id="venture"
            value={ventureId}
            onChange={(e) => handleVentureChange(e.target.value)}
            className={SELECT_CLASS}
            required
          >
            <option value="">— בחר מיזם —</option>
            {ventures.map((v) => (
              <option key={v.id} value={v.id}>
                {submitted[v.id] ? "✓ " : ""}
                {v.name}
                {v.members.length > 0 ? ` — ${v.members.join(", ")}` : ""}
              </option>
            ))}
          </select>
          {isEditing ? (
            <p className="text-sm text-warning-ink">
              כבר דירגתם את המיזם הזה. שליחה תעדכן את הדירוג הקיים.
            </p>
          ) : null}
        </div>
      </div>

      {DEMO_DAY_AXES.map((axis) => (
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
          {submitting ? "שולח..." : isEditing ? "עדכן דירוג" : "שלח דירוג"}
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
