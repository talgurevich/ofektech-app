"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Cohort, TaskReviewStatus, WorkbookEntry } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Rows } from "@/components/ui/page";
import { RowsSkeleton } from "@/components/skeletons";
import {
  ClipboardCheck,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  MessageSquare,
} from "lucide-react";
import { REVIEW_STATUS_LABEL } from "@/lib/task-review";
import { formatRelativeHe } from "@/lib/utils";
import { cn } from "@/lib/utils";

const SELECT_CLASS =
  "h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40";

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "tabular inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors",
        active
          ? "border-transparent bg-primary text-primary-foreground"
          : "border-input bg-background text-foreground hover:border-ink/40 hover:bg-muted"
      )}
    >
      {children}
    </button>
  );
}

type Row = WorkbookEntry & {
  venture: { id: string; name: string; cohort_id: string | null } | null;
  comment_count: number;
};

const UNASSIGNED_KEY = "__unassigned__";

export default function AdminTasksReviewPage() {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<Row[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [filterCohort, setFilterCohort] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<TaskReviewStatus | "">("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: entries }, { data: cohortData }] = await Promise.all([
      supabase
        .from("workbook_entries")
        .select("*, venture:ventures(id, name, cohort_id)")
        .eq("sheet_key", "tasks")
        .not("data->>review_status", "is", null)
        .order("updated_at", { ascending: false }),
      supabase
        .from("cohorts")
        .select("*")
        .order("created_at", { ascending: true }),
    ]);

    const baseRows = ((entries as unknown as Row[]) || []).filter((r) => {
      const status = r.data?.review_status;
      return status === "needs_correction" || status === "corrected";
    });

    if (baseRows.length > 0) {
      const ids = baseRows.map((r) => r.id);
      const { data: commentRows } = await supabase
        .from("task_comments")
        .select("entry_id")
        .in("entry_id", ids);
      const counts: Record<string, number> = {};
      for (const c of (commentRows || []) as { entry_id: string }[]) {
        counts[c.entry_id] = (counts[c.entry_id] || 0) + 1;
      }
      for (const r of baseRows) r.comment_count = counts[r.id] || 0;
    }

    setRows(baseRows);
    if (cohortData) setCohorts(cohortData);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const visibleRows = rows.filter((r) => {
    if (filterStatus && r.data?.review_status !== filterStatus) return false;
    if (filterCohort) {
      const cohortId = r.venture?.cohort_id || UNASSIGNED_KEY;
      if (cohortId !== filterCohort) return false;
    }
    return true;
  });

  const correctedCount = rows.filter(
    (r) => r.data?.review_status === "corrected"
  ).length;
  const needsCount = rows.filter(
    (r) => r.data?.review_status === "needs_correction"
  ).length;

  return (
    <>
      <PageHeader
        title="ביקורות משימות"
        description="משימות במצב ״תוקן, ממתין לאישור״ דורשות סקירה חוזרת מצידכם. משימות במצב ״דורש תיקון״ ממתינות לטיפול של חברי המיזם."
      >
        <div className="flex flex-wrap items-center gap-2">
          <FilterChip
            active={filterStatus === "corrected"}
            onClick={() =>
              setFilterStatus(filterStatus === "corrected" ? "" : "corrected")
            }
          >
            <CheckCircle2 className="size-4" />
            ממתין לאישור ({correctedCount})
          </FilterChip>
          <FilterChip
            active={filterStatus === "needs_correction"}
            onClick={() =>
              setFilterStatus(
                filterStatus === "needs_correction" ? "" : "needs_correction"
              )
            }
          >
            <AlertTriangle className="size-4" />
            דורש תיקון ({needsCount})
          </FilterChip>
          <select
            value={filterCohort}
            onChange={(e) => setFilterCohort(e.target.value)}
            aria-label="סינון לפי מחזור"
            className={SELECT_CLASS}
          >
            <option value="">כל המחזורים</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.is_active ? " · פעיל" : ""}
              </option>
            ))}
            <option value={UNASSIGNED_KEY}>ללא מחזור</option>
          </select>
          {!loading && (
            <span className="tabular ms-auto text-sm text-muted-foreground">
              {visibleRows.length} מתוך {rows.length}
            </span>
          )}
        </div>
      </PageHeader>

      {loading ? (
        <RowsSkeleton rows={6} />
      ) : visibleRows.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="אין משימות תחת ביקורת"
          description="משימות שתסמנו כדורשות תיקון בחוברת העבודה יופיעו כאן."
        />
      ) : (
        <Rows>
          {visibleRows.map((row) => {
            const status = row.data?.review_status as TaskReviewStatus;
            const taskText =
              typeof row.data?.task === "string" ? row.data.task : "—";
            const assignee =
              typeof row.data?.assignee === "string" ? row.data.assignee : "";
            const ventureName = row.venture?.name || "מיזם";
            return (
              <Link
                key={row.id}
                href={`/workbook?venture=${row.venture_id}&sheet=tasks&openTask=${row.id}`}
                className="-mx-3 flex items-start gap-4 rounded-xl px-3 py-4 transition-colors hover:bg-muted"
              >
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm leading-relaxed font-medium whitespace-pre-wrap text-foreground">
                    {taskText}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span>{ventureName}</span>
                    {assignee && <span>· אחראי: {assignee}</span>}
                    {row.comment_count > 0 && (
                      <span className="tabular inline-flex items-center gap-1 text-foreground">
                        <MessageSquare className="size-3" />
                        {row.comment_count}
                      </span>
                    )}
                    <span>· {formatRelativeHe(row.updated_at)}</span>
                  </p>
                </div>
                <Badge
                  variant={status === "needs_correction" ? "warning" : "ink"}
                  className="mt-0.5"
                >
                  {status === "needs_correction" ? (
                    <AlertTriangle />
                  ) : (
                    <CheckCircle2 />
                  )}
                  {REVIEW_STATUS_LABEL[status]}
                </Badge>
                <ChevronLeft className="mt-1 size-4 shrink-0 text-gray-400" />
              </Link>
            );
          })}
        </Rows>
      )}
    </>
  );
}
