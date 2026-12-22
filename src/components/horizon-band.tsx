import Link from "next/link";
import { cn, formatDate } from "@/lib/utils";

export type HorizonLecture = {
  id: string;
  title: string;
  scheduled_date: string;
  lecture_number: number | null;
};

/** Where today falls along the programme, 0 to 1, measured between lecture dates. */
function progressAlong(lectures: HorizonLecture[], today: string): number {
  const n = lectures.length;
  if (n === 0) return 0;
  if (today < lectures[0].scheduled_date) return 0;
  if (today >= lectures[n - 1].scheduled_date) return 1;
  if (n === 1) return 1;
  for (let i = 0; i < n - 1; i++) {
    const a = lectures[i].scheduled_date;
    const b = lectures[i + 1].scheduled_date;
    if (today >= a && today < b) {
      const span = Date.parse(b) - Date.parse(a);
      const into = Date.parse(today) - Date.parse(a);
      const frac = span > 0 ? into / span : 0;
      return (i + frac) / (n - 1);
    }
  }
  return 1;
}

/**
 * The portal's signature: the programme drawn as a horizon. Every lecture is a
 * mark on the line; the part already travelled is lit, and the next lecture is
 * called out. It opens each home screen.
 */
export function HorizonBand({
  greeting,
  subline,
  lectures = [],
  className,
  children,
}: {
  greeting: React.ReactNode;
  /** Shown under the greeting when there is no upcoming lecture to announce. */
  subline?: React.ReactNode;
  lectures?: HorizonLecture[];
  className?: string;
  children?: React.ReactNode;
}) {
  const today = new Date().toISOString().split("T")[0];
  const sorted = [...lectures].sort((a, b) =>
    a.scheduled_date.localeCompare(b.scheduled_date)
  );
  const n = sorted.length;
  const progress = progressAlong(sorted, today);
  const next = sorted.find((l) => l.scheduled_date >= today) ?? null;
  const doneCount = sorted.filter((l) => l.scheduled_date < today).length;
  const dateLine = new Intl.DateTimeFormat("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <section
      className={cn(
        "on-ink relative overflow-hidden rounded-[2rem] bg-ink px-6 pt-8 pb-7 text-white md:px-10 md:pt-10 md:pb-9",
        className
      )}
    >
      {/* First light: a glow that sits where today meets the line. */}
      {n > 0 && (
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-0 size-[28rem] translate-x-1/2 translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(34_197_94/0.28),transparent)]"
          style={{ insetInlineStart: `calc(2.5rem + (100% - 5rem) * ${progress})` }}
        />
      )}

      <div className="relative">
        <p className="text-sm text-white/60">{dateLine}</p>
        <h1 className="mt-2 text-4xl leading-[1.1] font-bold md:text-5xl">
          {greeting}
        </h1>
        {next ? (
          <p className="mt-4 text-base text-white/80">
            ההרצאה הבאה:{" "}
            <Link
              href="/lectures"
              className="font-semibold text-white underline decoration-brand decoration-2 underline-offset-4 hover:decoration-white"
            >
              {next.title}
            </Link>
            , {next.scheduled_date === today ? "היום" : formatDate(next.scheduled_date)}
          </p>
        ) : (
          subline && <p className="mt-4 text-base text-white/80">{subline}</p>
        )}
        {children}
      </div>

      {n > 1 && (
        <div className="relative mt-10">
          <div className="relative h-6">
            {/* the horizon */}
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/20" />
            <div
              className="absolute top-1/2 right-0 h-0.5 origin-right -translate-y-1/2 animate-horizon rounded-full bg-brand"
              style={{ width: `${progress * 100}%` }}
            />
            {sorted.map((l, i) => {
              const past = l.scheduled_date < today;
              const isNext = next?.id === l.id;
              return (
                <span
                  key={l.id}
                  title={`${l.lecture_number ? `${l.lecture_number}. ` : ""}${l.title} · ${formatDate(l.scheduled_date)}`}
                  className={cn(
                    "absolute top-1/2 block -translate-y-1/2 translate-x-1/2 rounded-full",
                    isNext
                      ? "size-3.5 bg-white ring-4 ring-brand/40"
                      : past
                        ? "size-2 bg-brand"
                        : "size-1.5 bg-white/40"
                  )}
                  style={{ insetInlineStart: `${(i / (n - 1)) * 100}%` }}
                />
              );
            })}
          </div>
          <div className="mt-2 flex items-baseline justify-between text-xs text-white/55">
            <span>{formatDate(sorted[0].scheduled_date)}</span>
            <span className="tabular text-white/75">
              {doneCount} מתוך {n} הרצאות מאחורינו
            </span>
            <span>{formatDate(sorted[n - 1].scheduled_date)}</span>
          </div>
        </div>
      )}
    </section>
  );
}
