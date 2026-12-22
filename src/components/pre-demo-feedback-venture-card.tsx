import { Badge } from "@/components/ui/badge";
import { Star } from "lucide-react";
import { formatDate } from "@/lib/utils";
import {
  PRE_DEMO_AXES,
  PRE_DEMO_ROLE_LABELS,
  PRE_DEMO_TOPIC_KEYS,
  ratingColumn,
  type PreDemoTopicKey,
} from "@/lib/pre-demo-topics";

export { PRE_DEMO_ROLE_LABELS };

export type PreDemoFeedbackRow = {
  id: string;
  venture_id: string;
  reviewer_name: string;
  reviewer_role: string | null;
  created_at: string;
} & Partial<Record<string, number | string | null>>;

function ratingOf(
  row: PreDemoFeedbackRow,
  topicKey: PreDemoTopicKey
): number | null {
  const v = row[ratingColumn(topicKey)];
  return typeof v === "number" ? v : null;
}

/** v1 rows predate the three-axis survey and carry none of the new ratings. */
function isLegacy(row: PreDemoFeedbackRow) {
  return PRE_DEMO_TOPIC_KEYS.every((k) => ratingOf(row, k) == null);
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return nums.reduce((s, n) => s + n, 0) / nums.length;
}

function Stars({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={
            n <= value
              ? "size-3.5 fill-warning text-warning"
              : "size-3.5 fill-transparent text-gray-300"
          }
        />
      ))}
      <span className="tabular ms-1 text-xs text-muted-foreground">{value}/5</span>
    </div>
  );
}

export function PreDemoFeedbackVentureCard({
  ventureName,
  items,
}: {
  ventureName: string;
  items: PreDemoFeedbackRow[];
}) {
  const axisAverages = PRE_DEMO_AXES.map((axis) => ({
    key: axis.key,
    title: axis.title,
    value: avg(
      items.flatMap((r) =>
        axis.topics
          .map((t) => ratingOf(r, t.key))
          .filter((v): v is number => v != null)
      )
    ),
    topics: axis.topics.map((t) => ({
      label: t.label,
      value: avg(
        items
          .map((r) => ratingOf(r, t.key))
          .filter((v): v is number => v != null)
      ),
    })),
  }));

  return (
    <section className="mt-12 first:mt-0">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-foreground">{ventureName}</h2>
        <Badge variant="secondary">{items.length} משובים</Badge>
      </div>

      {items.length === 0 ? (
        <p className="border-y border-line py-4 text-sm text-muted-foreground">
          אין משובים עדיין.
        </p>
      ) : (
        <>
          {/* Averages across all reviewers: the one panel of this venture. */}
          <div className="grid gap-x-8 gap-y-5 rounded-2xl bg-well p-5 sm:grid-cols-3">
            {axisAverages.map((axis) => (
              <div key={axis.key} className="min-w-0">
                <div className="flex items-baseline justify-between gap-2 border-b border-line pb-2">
                  <span className="text-sm font-semibold text-foreground">
                    {axis.title}
                  </span>
                  <span className="tabular text-sm font-semibold text-foreground">
                    {axis.value == null ? "-" : axis.value.toFixed(1)}
                    <span className="text-xs font-normal text-muted-foreground">
                      {" "}
                      / 5
                    </span>
                  </span>
                </div>
                <div className="mt-2 space-y-1">
                  {axis.topics.map((t) => (
                    <div
                      key={t.label}
                      className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground"
                    >
                      <span className="truncate">{t.label}</span>
                      <span className="tabular text-foreground">
                        {t.value == null ? "-" : t.value.toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="rows mt-2 border-b border-line">
            {items.map((r) => (
              <div key={r.id} className="py-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-foreground">
                      {r.reviewer_name}
                    </span>
                    {r.reviewer_role ? (
                      <Badge variant="outline">
                        {PRE_DEMO_ROLE_LABELS[r.reviewer_role] ?? r.reviewer_role}
                      </Badge>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(r.created_at)}
                  </span>
                </div>

                {isLegacy(r) ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    משוב בפורמט הישן, ללא דירוגי הצירים.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-3">
                    {PRE_DEMO_AXES.map((axis) => (
                      <div key={axis.key} className="min-w-0 space-y-2.5">
                        <div className="text-sm font-semibold text-foreground">
                          {axis.title}
                        </div>
                        {axis.topics.map((t) => {
                          const rating = ratingOf(r, t.key);
                          return (
                            <div key={t.key}>
                              <div className="mb-0.5 text-xs text-muted-foreground">
                                {t.label}
                              </div>
                              {rating == null ? (
                                <span className="text-xs text-gray-400">-</span>
                              ) : (
                                <Stars value={rating} />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
