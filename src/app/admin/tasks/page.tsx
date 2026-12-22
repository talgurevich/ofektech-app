"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { Paperclip, Plus, Send, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, PageHeader, Rows, Section } from "@/components/ui/page";
import { RowsSkeleton } from "@/components/skeletons";
import { cn } from "@/lib/utils";
import type { AdminBulkTask, Cohort, GuideChapter } from "@/lib/types";
import { ALL_COHORTS } from "@/lib/cohort-filter";

type VentureRow = {
  id: string;
  name: string;
  cohort_id: string | null;
};

const CATEGORY_OPTIONS = ["מוצר", "עיסקי"] as const;
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const SELECT_CLASS =
  "h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40";

export default function AdminBulkTasksPage() {
  const supabase = useMemo(() => createClient(), []);
  const [allVentures, setAllVentures] = useState<VentureRow[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  // "" until cohorts load, then the active cohort id (or ALL_COHORTS).
  const [filterCohortId, setFilterCohortId] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [taskText, setTaskText] = useState("");
  const [category, setCategory] = useState<string>("מוצר");
  const [assignee, setAssignee] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [guideChapters, setGuideChapters] = useState<GuideChapter[]>([]);
  const [guideChapterId, setGuideChapterId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  useEffect(() => {
    (async () => {
      const [{ data: ventureData }, { data: chapterData }, { data: cohortData }] =
        await Promise.all([
          supabase.from("ventures").select("id, name, cohort_id").order("name"),
          supabase
            .from("guide_chapters")
            .select("*")
            .order("chapter_number", { ascending: true }),
          supabase.from("cohorts").select("*").order("created_at"),
        ]);
      setAllVentures((ventureData || []) as VentureRow[]);
      setGuideChapters((chapterData || []) as GuideChapter[]);
      const cohortRows = (cohortData || []) as Cohort[];
      setCohorts(cohortRows);
      setFilterCohortId(
        (prev) => prev || cohortRows.find((c) => c.is_active)?.id || ALL_COHORTS
      );
      setLoading(false);
    })();
  }, [supabase]);

  // Bulk tasks go to the running cohort by default; alumni ventures are
  // reachable through the cohort select.
  const ventures = useMemo(
    () =>
      filterCohortId === ALL_COHORTS
        ? allVentures
        : allVentures.filter((v) => v.cohort_id === filterCohortId),
    [allVentures, filterCohortId]
  );

  const allSelected = ventures.length > 0 && selected.size === ventures.length;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(ventures.map((v) => v.id)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!taskText.trim() || selected.size === 0) return;
    setSubmitting(true);

    const fd = new FormData();
    fd.append("task_text", taskText.trim());
    fd.append("category", category);
    if (assignee.trim()) fd.append("assignee", assignee.trim());
    if (dueDate) fd.append("due_date", dueDate);
    if (guideChapterId) fd.append("guide_chapter_id", guideChapterId);
    fd.append("venture_ids", Array.from(selected).join(","));
    for (const f of stagedFiles) fd.append("files", f, f.name);

    let body:
      | { bulk_task_id: string; target_count: number; file_count: number }
      | { error: string };
    let res: Response;
    try {
      res = await fetch("/api/admin/bulk-tasks", {
        method: "POST",
        body: fd,
      });
      body = (await res.json()) as
        | { bulk_task_id: string; target_count: number; file_count: number }
        | { error: string };
    } catch (err) {
      toast.error(
        `שגיאה: ${err instanceof Error ? err.message : "שגיאת רשת"}`
      );
      setSubmitting(false);
      return;
    }

    if (!res.ok || "error" in body) {
      const errMsg = "error" in body ? body.error : `HTTP ${res.status}`;
      toast.error(`שגיאה: ${errMsg}`);
      setSubmitting(false);
      return;
    }

    toast.success(
      `המשימה נוספה ל־${body.target_count} מיזמים${
        body.file_count > 0 ? ` (כולל ${body.file_count} קבצים)` : ""
      }`
    );

    const preview = taskText.trim().slice(0, 120);
    const ventureNames = ventures
      .filter((v) => selected.has(v.id))
      .map((v) => v.name)
      .slice(0, 4)
      .join(", ");
    const more =
      body.target_count > 4 ? ` ועוד ${body.target_count - 4}` : "";
    fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "bulk_task",
        description: `משימה נוספה ל־${body.target_count} מיזמים (${ventureNames}${more}): "${preview}"${
          body.file_count > 0 ? ` [${body.file_count} קבצים]` : ""
        }`,
      }),
    });

    setTaskText("");
    setAssignee("");
    setDueDate("");
    setGuideChapterId("");
    setSelected(new Set());
    setStagedFiles([]);
    setSubmitting(false);
    // Bump a refresh signal for the history list (added in Task 8)
    setHistoryRefreshKey((k) => k + 1);
  }

  return (
    <>
      <PageHeader
        title="משימות למיזמים"
        description="הוספת משימה חדשה לטבלת העבודה של מיזם או של כל המיזמים בבת אחת."
      />

      <div>
      <Section title="פרטי המשימה">
        {loading ? (
          <div role="status" aria-label="טוען" className="max-w-3xl space-y-7">
            {[24, 10, 10, 40].map((h, i) => (
              <div key={i} className="space-y-2.5">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="rounded-xl" style={{ height: `${h * 4}px` }} />
              </div>
            ))}
            <Skeleton className="h-10 w-36 rounded-full" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
            <div className="space-y-2">
              <Label htmlFor="bulk-task-text">תיאור המשימה</Label>
              <Textarea
                id="bulk-task-text"
                value={taskText}
                onChange={(e) => setTaskText(e.target.value)}
                required
                rows={4}
                placeholder="מה צריך לעשות?"
                className="resize-y"
              />
            </div>

            <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="bulk-task-category">קטגוריה</Label>
                <Input
                  id="bulk-task-category"
                  list="admin-bulk-task-categories"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="בחר או הוסף קטגוריה..."
                />
                <datalist id="admin-bulk-task-categories">
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-2">
                <Label htmlFor="bulk-task-assignee">אחראי ביצוע (אופציונלי)</Label>
                <Input
                  id="bulk-task-assignee"
                  type="text"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  placeholder="שם או צוות"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bulk-task-due">תאריך לביצוע (אופציונלי)</Label>
                <Input
                  id="bulk-task-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  dir="ltr"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bulk-task-chapter">
                פרק יעד בחוברת העבודה (אופציונלי)
              </Label>
              <select
                id="bulk-task-chapter"
                value={guideChapterId}
                onChange={(e) => setGuideChapterId(e.target.value)}
                className={cn(SELECT_CLASS, "w-full")}
              >
                <option value="">ללא, אל תקשר לפרק</option>
                {guideChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.chapter_number}. {c.title}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                אם תבחרו פרק, הצוותים יוכלו להוסיף את תשובת המשימה ישירות לאותו
                פרק בחוברת העבודה שלהם.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">
                קבצים מצורפים (אופציונלי)
              </p>
              {fileError && (
                <div
                  role="alert"
                  className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {fileError}
                </div>
              )}
              {stagedFiles.length > 0 && (
                <ul className="rows border-y border-line">
                  {stagedFiles.map((f, idx) => (
                    <li
                      key={`${f.name}-${idx}`}
                      className="flex items-center gap-3 py-2 text-sm text-foreground"
                    >
                      <Paperclip className="size-4 shrink-0 text-gray-400" />
                      <span className="min-w-0 flex-1 truncate">{f.name}</span>
                      <span dir="ltr" className="tabular text-xs text-muted-foreground">
                        {f.size < 1024 * 1024
                          ? `${(f.size / 1024).toFixed(0)} KB`
                          : `${(f.size / 1024 / 1024).toFixed(1)} MB`}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          setStagedFiles((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        title="הסר"
                        aria-label={`הסר את ${f.name}`}
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <label
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "focus-within:ring-3 focus-within:ring-ring",
                    stagedFiles.length >= MAX_FILES &&
                      "pointer-events-none opacity-50"
                  )}
                >
                  <Plus />
                  <span>הוסף קבצים</span>
                  <input
                    type="file"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      setFileError("");
                      const picked = Array.from(e.target.files || []);
                      if (stagedFiles.length + picked.length > MAX_FILES) {
                        setFileError(`מותר עד ${MAX_FILES} קבצים`);
                        e.target.value = "";
                        return;
                      }
                      const tooBig = picked.find((f) => f.size > MAX_FILE_BYTES);
                      if (tooBig) {
                        setFileError(`הקובץ "${tooBig.name}" גדול מ-10MB`);
                        e.target.value = "";
                        return;
                      }
                      setStagedFiles((prev) => [...prev, ...picked]);
                      e.target.value = "";
                    }}
                  />
                </label>
                <p className="text-xs text-muted-foreground">
                  עד {MAX_FILES} קבצים, עד 10MB לקובץ
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-foreground">
                  בחירת מיזמים
                  {selected.size > 0 && (
                    <span className="tabular ms-2 font-normal text-muted-foreground">
                      {selected.size} נבחרו
                    </span>
                  )}
                </p>
                <div className="flex items-center gap-3">
                  <select
                    value={filterCohortId}
                    onChange={(e) => {
                      setFilterCohortId(e.target.value);
                      setSelected(new Set());
                    }}
                    aria-label="מחזור"
                    className={cn(SELECT_CLASS, "h-8")}
                  >
                    {cohorts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.is_active ? " · פעיל" : ""}
                      </option>
                    ))}
                    <option value={ALL_COHORTS}>כל המחזורים</option>
                  </select>
                  <Button
                    type="button"
                    variant="link"
                    onClick={toggleAll}
                    disabled={ventures.length === 0}
                  >
                    {allSelected ? "ביטול בחירה" : "בחר הכל"}
                  </Button>
                </div>
              </div>
              <div className="rows max-h-72 overflow-y-auto rounded-xl border border-input">
                {ventures.length === 0 ? (
                  <p className="p-4 text-center text-sm text-muted-foreground">
                    אין מיזמים במחזור שנבחר
                  </p>
                ) : (
                  ventures.map((v) => {
                    const checked = selected.has(v.id);
                    return (
                      <label
                        key={v.id}
                        className="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(v.id)}
                          className="size-4 cursor-pointer accent-brand"
                        />
                        <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                          {v.name}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <Button
              type="submit"
              disabled={!taskText.trim() || selected.size === 0}
              loading={submitting}
            >
              {!submitting && <Send />}
              {submitting ? "שולח..." : "צור משימה"}
            </Button>
          </form>
        )}
      </Section>

      <BulkTaskHistory refreshKey={historyRefreshKey} />
      </div>
    </>
  );
}

type BulkTaskRow = AdminBulkTask & {
  current_count: number;
  file_count: number;
};

function BulkTaskHistory({
  refreshKey,
}: {
  refreshKey: number;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<BulkTaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedFiles, setExpandedFiles] = useState<
    { id: string; file_name: string; storage_path: string; size_bytes: number | null }[]
  >([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: bulk } = await supabase
        .from("admin_bulk_tasks")
        .select("*")
        .order("created_at", { ascending: false });
      const list = (bulk as AdminBulkTask[]) || [];

      // For each bulk task, fetch current entry count and distinct file count.
      const enriched: BulkTaskRow[] = await Promise.all(
        list.map(async (b) => {
          const { count: cur } = await supabase
            .from("workbook_entries")
            .select("id", { count: "exact", head: true })
            .eq("bulk_task_id", b.id);
          const { data: files } = await supabase
            .from("workbook_task_files")
            .select("storage_path")
            .eq("bulk_task_id", b.id);
          const distinctFiles = new Set(
            (files || []).map((r) => r.storage_path as string)
          );
          return {
            ...b,
            current_count: cur ?? 0,
            file_count: distinctFiles.size,
          };
        })
      );
      setRows(enriched);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function toggleFiles(b: BulkTaskRow) {
    if (expandedId === b.id) {
      setExpandedId(null);
      setExpandedFiles([]);
      return;
    }
    const requestedId = b.id;
    setExpandedId(requestedId);
    setExpandedFiles([]);
    const { data } = await supabase
      .from("workbook_task_files")
      .select("id, file_name, storage_path, size_bytes")
      .eq("bulk_task_id", requestedId);
    // Dedupe by storage_path (same file across many ventures shows once)
    const seen = new Set<string>();
    const unique = (data || [])
      .filter((r) => {
        const p = r.storage_path as string;
        if (seen.has(p)) return false;
        seen.add(p);
        return true;
      })
      .map((r) => ({
        id: r.id as string,
        file_name: r.file_name as string,
        storage_path: r.storage_path as string,
        size_bytes: (r.size_bytes as number | null) ?? null,
      }));
    // Drop stale results: another row may have been expanded mid-fetch.
    setExpandedId((current) => {
      if (current === requestedId) setExpandedFiles(unique);
      return current;
    });
  }

  async function downloadFile(path: string, name: string) {
    const { data } = await supabase.storage
      .from("workbook-task-files")
      .createSignedUrl(path, 3600, { download: name });
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }

  async function handleDelete(b: BulkTaskRow) {
    const filesClause =
      b.file_count > 0 ? " פעולה זו תמחק גם את הקבצים שצורפו." : "";
    const confirmMsg =
      b.current_count > 0
        ? `למחוק את המשימה מ-${b.current_count} המיזמים שבהם היא עדיין מופיעה?${filesClause}`
        : `למחוק את הרשומה מההיסטוריה? (המשימה כבר אינה קיימת באף מיזם)`;
    if (!confirm(confirmMsg)) return;
    setBusyId(b.id);
    const res = await fetch(`/api/admin/bulk-tasks/${b.id}`, {
      method: "DELETE",
    });
    setBusyId(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(`שגיאה: ${body?.error || res.status}`);
      return;
    }
    toast.success("המשימה נמחקה");
    await load();
  }

  return (
    <Section title="משימות שנשלחו">
      {loading && rows.length === 0 ? (
        <RowsSkeleton rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="עדיין לא נשלחו משימות בקבוצה"
          description="משימה שתיצרו בטופס שלמעלה תופיע כאן, עם מספר המיזמים שקיבלו אותה."
        />
      ) : (
        <Rows>
          {rows.map((b) => (
            <div key={b.id} className="flex items-start gap-3 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-medium text-foreground">
                  {b.task_text}
                </p>
                <div className="tabular mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {b.category && <span>קטגוריה: {b.category}</span>}
                  {b.assignee && <span>אחראי: {b.assignee}</span>}
                  {b.due_date && <span>יעד: {b.due_date}</span>}
                  <span>
                    נשלח: {new Date(b.created_at).toLocaleDateString("he-IL")}
                  </span>
                  <span>
                    נשלח ל-{b.target_count} · עדיין ב-{b.current_count}
                  </span>
                  {b.file_count > 0 && (
                    <button
                      type="button"
                      aria-expanded={expandedId === b.id}
                      aria-label={`${b.file_count} קבצים מצורפים`}
                      onClick={() => toggleFiles(b)}
                      className="inline-flex items-center gap-1 text-brand-ink hover:underline"
                    >
                      <Paperclip className="size-3" />
                      {b.file_count}
                    </button>
                  )}
                </div>
                {expandedId === b.id && expandedFiles.length > 0 && (
                  <ul className="mt-2 rounded-xl bg-well px-3 py-1.5 text-xs text-foreground">
                    {expandedFiles.map((f) => (
                      <li key={f.id} className="flex items-center gap-2 py-1">
                        <Paperclip className="size-3 shrink-0 text-gray-400" />
                        <span className="min-w-0 flex-1 truncate">
                          {f.file_name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            downloadFile(f.storage_path, f.file_name)
                          }
                          className="text-brand-ink hover:underline"
                        >
                          הורדה
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => handleDelete(b)}
                loading={busyId === b.id}
                title="מחק משימה מכל המיזמים"
                aria-label="מחק משימה מכל המיזמים"
                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                {busyId !== b.id && <Trash2 />}
              </Button>
            </div>
          ))}
        </Rows>
      )}
    </Section>
  );
}
