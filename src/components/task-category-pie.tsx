// Slice colours come from the chart tokens in globals.css; the second half of
// the list is the same hues tinted towards the page so nine categories stay apart.
const PALETTE = [
  "var(--chart-2)",
  "var(--chart-1)",
  "var(--chart-3)",
  "var(--chart-4)",
  "color-mix(in srgb, var(--chart-2) 45%, var(--background))",
  "color-mix(in srgb, var(--chart-1) 55%, var(--background))",
  "color-mix(in srgb, var(--chart-3) 50%, var(--background))",
  "color-mix(in srgb, var(--chart-4) 50%, var(--background))",
  "var(--chart-5)",
];
const UNCATEGORIZED_COLOR = "var(--color-gray-300)";
const EMPTY_COLOR = "var(--color-gray-200)";

const UNCATEGORIZED = "ללא קטגוריה";

type TaskRow = {
  data: Record<string, unknown> | null;
};

type Slice = { label: string; count: number; color: string; pct: number };

function buildSlices(tasks: TaskRow[]): { slices: Slice[]; total: number } {
  const counts = new Map<string, number>();
  for (const row of tasks) {
    const data = (row.data || {}) as Record<string, unknown>;
    const raw = typeof data.category === "string" ? data.category.trim() : "";
    const label = raw || UNCATEGORIZED;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

  const slices: Slice[] = sorted.map(([label, count], i) => ({
    label,
    count,
    color: label === UNCATEGORIZED ? UNCATEGORIZED_COLOR : PALETTE[i % PALETTE.length],
    pct: total === 0 ? 0 : (count / total) * 100,
  }));

  return { slices, total };
}

function buildGradient(slices: Slice[]): string {
  if (slices.length === 0) return EMPTY_COLOR;
  if (slices.length === 1) return slices[0].color;
  let start = 0;
  const stops: string[] = [];
  for (const s of slices) {
    const end = start + s.pct;
    stops.push(`${s.color} ${start.toFixed(2)}% ${end.toFixed(2)}%`);
    start = end;
  }
  return `conic-gradient(${stops.join(", ")})`;
}

export function TaskCategoryPie({
  tasks,
  title = "התפלגות משימות לפי קטגוריה",
  headingLevel = "h2",
}: {
  tasks: TaskRow[];
  title?: string;
  /** h2 when it stands as a page section, h3 when nested under another heading. */
  headingLevel?: "h2" | "h3";
}) {
  const { slices, total } = buildSlices(tasks);
  const Heading = headingLevel;

  return (
    <div>
      <Heading
        className={
          headingLevel === "h2"
            ? "mb-4 text-lg font-semibold text-foreground"
            : "mb-3 text-sm font-semibold text-foreground"
        }
      >
        {title}
      </Heading>
      {total === 0 ? (
        <p className="text-sm text-muted-foreground">אין משימות להצגה</p>
      ) : (
        <div className="flex flex-col items-center gap-x-8 gap-y-6 sm:flex-row">
          <div
            className="relative size-36 shrink-0 rounded-full"
            style={{ background: buildGradient(slices) }}
            role="img"
            aria-label="תרשים עוגה של משימות לפי קטגוריה"
          >
            <div className="absolute inset-5 flex items-center justify-center rounded-full bg-background">
              <div className="text-center">
                <p className="tabular font-display text-3xl leading-none font-bold text-foreground">
                  {total}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">משימות</p>
              </div>
            </div>
          </div>

          <ul className="rows w-full min-w-0 flex-1 border-y border-line">
            {slices.map((s) => (
              <li key={s.label} className="flex items-center gap-3 py-2 text-sm">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: s.color }}
                />
                <span className="min-w-0 flex-1 truncate text-foreground">
                  {s.label}
                </span>
                <span className="tabular text-xs text-muted-foreground">
                  {s.count} · {s.pct.toFixed(0)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
