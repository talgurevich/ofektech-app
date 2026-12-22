"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, Section } from "@/components/ui/page";
import { Download, Trophy, ChevronDown, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DEMO_DAY_AXES,
  DEMO_DAY_TOPICS,
  DEMO_DAY_TOPIC_KEYS,
  ratingColumn,
} from "@/lib/demo-day-topics";
import { mean, stdev, overallOf, type ScoreRow } from "@/lib/demo-day-scoring";

export type ResultVenture = {
  id: string;
  name: string;
  members: string[];
};

export type { ScoreRow };

type Mode = "raw" | "normalized";

// Two ventures within this many points (on the 1–5 scale) are close enough that
// judge-to-judge calibration, not the ventures, may be deciding the order.
const CLOSE_CALL_THRESHOLD = 0.15;

export function DemoDayResults({
  ventures,
  rows,
}: {
  ventures: ResultVenture[];
  rows: ScoreRow[];
}) {
  const [mode, setMode] = useState<Mode>("raw");
  const [openVentureId, setOpenVentureId] = useState<string | null>(null);

  const judges = useMemo(() => {
    const map = new Map<string, string>();
    // rows arrive newest-first, so the first spelling seen is the most recent one
    for (const r of rows) {
      if (!map.has(r.judge_name_key)) map.set(r.judge_name_key, r.judge_name);
    }
    return [...map.entries()]
      .map(([key, name]) => ({ key, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "he"));
  }, [rows]);

  const rowsByVenture = useMemo(() => {
    const map = new Map<string, ScoreRow[]>();
    for (const r of rows) {
      const arr = map.get(r.venture_id) ?? [];
      arr.push(r);
      map.set(r.venture_id, arr);
    }
    return map;
  }, [rows]);

  // Per-judge z-scores: a judge who rates everything 4–5 and one who caps at 3
  // otherwise contribute on different scales, which on a tight field can decide
  // first place by itself.
  const zByRowId = useMemo(() => {
    const byJudge = new Map<string, ScoreRow[]>();
    for (const r of rows) {
      const arr = byJudge.get(r.judge_name_key) ?? [];
      arr.push(r);
      byJudge.set(r.judge_name_key, arr);
    }
    const z = new Map<string, number>();
    for (const judgeRows of byJudge.values()) {
      const overalls = judgeRows.map(overallOf);
      const m = mean(overalls);
      const sd = stdev(overalls);
      judgeRows.forEach((r, i) => {
        z.set(r.id, sd === 0 ? 0 : (overalls[i] - m) / sd);
      });
    }
    return z;
  }, [rows]);

  const leaderboard = useMemo(() => {
    const entries = ventures.map((v) => {
      const vRows = rowsByVenture.get(v.id) ?? [];
      const overalls = vRows.map(overallOf);
      const axisScores = DEMO_DAY_AXES.map((axis) => ({
        key: axis.key,
        title: axis.title,
        score: mean(
          vRows.flatMap((r) => axis.topics.map((t) => r[ratingColumn(t.key)]))
        ),
      }));
      return {
        venture: v,
        judgeCount: vRows.length,
        raw: mean(overalls),
        normalized: mean(vRows.map((r) => zByRowId.get(r.id) ?? 0)),
        spread:
          overalls.length > 1 ? Math.max(...overalls) - Math.min(...overalls) : 0,
        axisScores,
      };
    });

    const scored = entries.filter((e) => e.judgeCount > 0);
    const unscored = entries.filter((e) => e.judgeCount === 0);

    scored.sort((a, b) =>
      mode === "raw" ? b.raw - a.raw : b.normalized - a.normalized
    );

    return { scored, unscored };
  }, [ventures, rowsByVenture, zByRowId, mode]);

  const closeCall =
    mode === "raw" &&
    leaderboard.scored.length > 1 &&
    leaderboard.scored[0].raw - leaderboard.scored[1].raw <
      CLOSE_CALL_THRESHOLD;

  const missing = useMemo(() => {
    const scoredPairs = new Set(rows.map((r) => `${r.judge_name_key}|${r.venture_id}`));
    let count = 0;
    for (const j of judges) {
      for (const v of ventures) {
        if (!scoredPairs.has(`${j.key}|${v.id}`)) count++;
      }
    }
    return count;
  }, [rows, judges, ventures]);

  function exportCsv() {
    const header = [
      "מיזם",
      "שופט",
      ...DEMO_DAY_TOPICS.map((t) => t.label),
      "ממוצע",
      "עודכן",
    ];
    const ventureName = new Map(ventures.map((v) => [v.id, v.name]));
    const lines = rows.map((r) =>
      [
        ventureName.get(r.venture_id) ?? r.venture_id,
        r.judge_name,
        ...DEMO_DAY_TOPIC_KEYS.map((k) => String(r[ratingColumn(k)])),
        overallOf(r).toFixed(2),
        r.updated_at,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = "﻿" + [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "demo-day-scores.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Trophy}
        title="עדיין לא התקבלו דירוגים מהשופטים"
        description={
          <>
            הקישור לשופטים:{" "}
            <code dir="ltr" className="rounded-full bg-well px-2.5 py-0.5 text-xs text-foreground">
              /demo-day-judges
            </code>
          </>
        }
      />
    );
  }

  const th = "py-2.5 text-xs font-medium text-muted-foreground";

  return (
    <div>
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="שיטת חישוב"
          className="inline-flex rounded-full bg-well p-1"
        >
          {(
            [
              ["raw", "ממוצע גולמי"],
              ["normalized", "מנורמל לפי שופט"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              onClick={() => setMode(key)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                mode === key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="tabular text-sm text-muted-foreground">
            {judges.length} שופטים · {ventures.length} מיזמים
          </span>
          <Button type="button" variant="outline" size="sm" onClick={exportCsv}>
            <Download />
            ייצוא CSV
          </Button>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {mode === "normalized" ? (
          <p className="max-w-prose text-sm text-muted-foreground">
            ציון מנורמל (z-score): כל שופט מוצמד לממוצע ולפיזור שלו עצמו, כדי
            שנדיבות או קמצנות של שופט בודד לא תכריע. 0 = ממוצע אותו שופט.
          </p>
        ) : null}

        {closeCall ? (
          <div className="flex items-start gap-3 rounded-2xl bg-warning/20 px-4 py-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning-ink" />
            <p className="text-sm text-warning-ink">
              המקום הראשון והשני צמודים (פער של{" "}
              {(leaderboard.scored[0].raw - leaderboard.scored[1].raw).toFixed(2)}{" "}
              נקודות). כדאי להשוות מול התצוגה המנורמלת לפני שמכריזים.
            </p>
          </div>
        ) : null}

        {missing > 0 ? (
          <p className="text-sm text-muted-foreground">
            חסרים {missing} כרטיסי ניקוד להשלמה מלאה (כל שופט × כל מיזם). ראו
            טבלת ההשלמה למטה.
          </p>
        ) : null}
      </div>

      {/* Leaderboard */}
      <Section title="דירוג" className="mt-10 first:mt-10">
        <div className="rows border-y border-line">
          {leaderboard.scored.map((entry, index) => {
            const isOpen = openVentureId === entry.venture.id;
            const vRows = rowsByVenture.get(entry.venture.id) ?? [];
            const next = leaderboard.scored[index + 1];
            const gap = next
              ? mode === "raw"
                ? entry.raw - next.raw
                : entry.normalized - next.normalized
              : null;

            return (
              <div key={entry.venture.id} className="py-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenVentureId(isOpen ? null : entry.venture.id)
                  }
                  className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-xl px-3 py-1.5 text-start transition-colors hover:bg-muted"
                >
                  <span
                    className={cn(
                      "tabular flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                      index === 0
                        ? "bg-brand text-ink"
                        : index < 3
                          ? "bg-ink/8 text-ink"
                          : "text-muted-foreground"
                    )}
                  >
                    {index === 0 ? <Trophy className="size-4" /> : index + 1}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-foreground">
                      {entry.venture.name}
                    </span>
                    {entry.venture.members.length > 0 ? (
                      <span className="block truncate text-xs text-muted-foreground">
                        {entry.venture.members.join(", ")}
                      </span>
                    ) : null}
                  </span>

                  <span className="shrink-0 text-end">
                    <span
                      dir="ltr"
                      className="tabular block font-display text-2xl leading-none font-bold text-foreground"
                    >
                      {mode === "raw"
                        ? entry.raw.toFixed(2)
                        : (entry.normalized >= 0 ? "+" : "") +
                          entry.normalized.toFixed(2)}
                    </span>
                    <span className="tabular mt-1 block text-xs text-muted-foreground">
                      {entry.judgeCount} שופטים
                      {gap !== null ? ` · פער ${gap.toFixed(2)}` : ""}
                    </span>
                  </span>

                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 text-gray-400 transition-transform",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>

                {/* Axis summary */}
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 ps-13 text-xs text-muted-foreground">
                  {entry.axisScores.map((a) => (
                    <span key={a.key}>
                      {a.title}:{" "}
                      <span className="tabular font-semibold text-foreground">
                        {a.score.toFixed(2)}
                      </span>
                    </span>
                  ))}
                  {entry.spread >= 1.5 ? (
                    <span className="tabular text-warning-ink">
                      פיזור בין שופטים: {entry.spread.toFixed(2)}
                    </span>
                  ) : null}
                </div>

                {isOpen ? (
                  <div className="mt-4 overflow-x-auto rounded-2xl bg-well px-4 py-2">
                    <table className="tabular w-full border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-line">
                          <th className={cn(th, "pe-3 text-start whitespace-nowrap")}>
                            שופט
                          </th>
                          {DEMO_DAY_TOPICS.map((t) => (
                            <th key={t.key} className={cn(th, "min-w-24 px-2 text-center")}>
                              {t.label}
                            </th>
                          ))}
                          <th className={cn(th, "ps-3 text-center whitespace-nowrap")}>
                            ממוצע
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {vRows.map((r) => (
                          <tr key={r.id} className="border-b border-line">
                            <td className="py-2 pe-3 font-medium whitespace-nowrap text-foreground">
                              {r.judge_name}
                            </td>
                            {DEMO_DAY_TOPIC_KEYS.map((k) => (
                              <td key={k} className="px-2 py-2 text-center">
                                {r[ratingColumn(k)]}
                              </td>
                            ))}
                            <td className="py-2 ps-3 text-center font-semibold">
                              {overallOf(r).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                        <tr>
                          <td className="py-2 pe-3 font-semibold text-muted-foreground">
                            ממוצע
                          </td>
                          {DEMO_DAY_TOPIC_KEYS.map((k) => (
                            <td key={k} className="px-2 py-2 text-center font-semibold">
                              {mean(vRows.map((r) => r[ratingColumn(k)])).toFixed(2)}
                            </td>
                          ))}
                          <td className="py-2 ps-3 text-center font-bold text-foreground">
                            {entry.raw.toFixed(2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {leaderboard.unscored.length > 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">טרם דורגו:</span>{" "}
            {leaderboard.unscored.map((e) => e.venture.name).join(", ")}
          </p>
        ) : null}
      </Section>

      {/* Completeness grid */}
      <Section title="השלמת שיפוט (שופט × מיזם)">
        <div className="overflow-x-auto">
          <table className="border-collapse text-sm">
            <thead>
              <tr className="border-b border-line">
                <th
                  className={cn(
                    th,
                    "sticky start-0 bg-background pe-4 text-start whitespace-nowrap"
                  )}
                >
                  מיזם
                </th>
                {judges.map((j) => (
                  <th key={j.key} className={cn(th, "px-3 text-center whitespace-nowrap")}>
                    {j.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ventures.map((v) => {
                const vRows = rowsByVenture.get(v.id) ?? [];
                const byJudge = new Set(vRows.map((r) => r.judge_name_key));
                return (
                  <tr key={v.id} className="border-b border-line last:border-0">
                    <td className="sticky start-0 bg-background py-2 pe-4 whitespace-nowrap text-foreground">
                      {v.name}
                    </td>
                    {judges.map((j) => (
                      <td key={j.key} className="px-3 py-2 text-center">
                        {byJudge.has(j.key) ? (
                          <span className="font-bold text-brand-ink">✓</span>
                        ) : (
                          <span className="text-gray-300">–</span>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
