import { Badge } from "@/components/ui/badge";
import { Trophy, Star, ChevronDown } from "lucide-react";
import { DEMO_DAY_TOPIC_LABELS } from "@/lib/demo-day-topics";
import type { VentureSummary } from "@/lib/demo-day-scoring";

// The venture's own Demo Day result. Averages only: per-judge rows and judge
// names stay on the owner-only admin page.

function Stars({ value }: { value: number }) {
  const rounded = Math.round(value);
  return (
    <div className="flex items-center gap-0.5" aria-label={`${value.toFixed(2)} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={
            n <= rounded
              ? "size-4 fill-warning text-warning"
              : "size-4 fill-transparent text-gray-300"
          }
        />
      ))}
    </div>
  );
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  const pct = Math.max(0, Math.min(100, ((score - 1) / 4) * 100));
  return (
    <div className="flex items-center gap-3">
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">{label}</span>
      <div className="h-1.5 w-28 shrink-0 overflow-hidden rounded-full bg-ink/10 sm:w-40">
        <div
          className="h-full rounded-full bg-brand"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="tabular w-10 shrink-0 text-end text-sm font-semibold text-foreground">
        {score.toFixed(2)}
      </span>
    </div>
  );
}

export function DemoDayScoreCard({
  summary,
  rank,
}: {
  summary: VentureSummary;
  rank: { rank: number; of: number } | null;
}) {
  const isWinner = rank?.rank === 1;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Trophy
              className={isWinner ? "size-5 text-warning-ink" : "size-5 text-gray-400"}
            />
            ציון פאנל השופטים
            {isWinner && <Badge variant="warning">מקום ראשון</Badge>}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Demo Day</p>
        </div>
        <p className="text-sm text-muted-foreground">
          ממוצע של {summary.judgeCount} שופטים
        </p>
      </div>

      <div className="border-y border-line py-5">
        {/* Headline */}
        <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="tabular font-display text-5xl leading-none font-bold text-foreground">
                {summary.overall.toFixed(2)}
              </span>
              <span className="text-sm text-muted-foreground">/ 5</span>
            </div>
            <div className="mt-2">
              <Stars value={summary.overall} />
            </div>
          </div>
          {rank ? (
            <div>
              <p className="text-sm text-muted-foreground">דירוג</p>
              <p className="mt-1 text-2xl leading-tight font-bold text-foreground">
                מקום {rank.rank}
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  מתוך {rank.of}
                </span>
              </p>
            </div>
          ) : null}
        </div>

        {/* Axes */}
        <div className="mt-6 space-y-2.5">
          {summary.axes.map((a) => (
            <ScoreBar key={a.key} label={a.title} score={a.score} />
          ))}
        </div>

        {/* Per-criterion detail */}
        <details className="group mt-5">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium text-brand-ink select-none hover:underline [&::-webkit-details-marker]:hidden">
            פירוט לפי קריטריון
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-3 space-y-2.5">
            {summary.topics.map((t) => (
              <ScoreBar
                key={t.key}
                label={DEMO_DAY_TOPIC_LABELS[t.key]}
                score={t.score}
              />
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
