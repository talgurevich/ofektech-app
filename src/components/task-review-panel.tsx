"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type {
  TaskComment,
  TaskReviewStatus,
  UserRole,
  WorkbookEntry,
} from "@/lib/types";
import { REVIEW_STATUS_LABEL, getReviewStatus } from "@/lib/task-review";
import { formatRelativeHe } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Send, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

interface Props {
  entry: WorkbookEntry;
  ventureId: string;
  ventureName?: string;
  open: boolean;
  onClose: () => void;
  userRole?: UserRole;
  onStatusChange?: (next: TaskReviewStatus | null) => void;
}

export function TaskReviewPanel({
  entry,
  ventureId,
  ventureName,
  open,
  onClose,
  userRole,
  onStatusChange,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState("");

  const isAdmin = userRole === "admin";
  const status = getReviewStatus(entry);
  const taskText =
    typeof entry.data?.task === "string" ? entry.data.task : "";

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("task_comments")
      .select("*, author:author_id(id, full_name, avatar_url, role)")
      .eq("entry_id", entry.id)
      .order("created_at", { ascending: true });
    setComments((data as TaskComment[]) || []);
    setLoading(false);
  }, [supabase, entry.id]);

  useEffect(() => {
    if (open) {
      setError("");
      setDraft("");
      refresh();
    }
  }, [open, refresh]);

  async function handlePost() {
    if (!draft.trim() || posting) return;
    setPosting(true);
    setError("");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError("יש להתחבר מחדש");
      setPosting(false);
      return;
    }
    const { error: insErr } = await supabase.from("task_comments").insert({
      entry_id: entry.id,
      author_id: user.id,
      content: draft.trim(),
    });
    if (insErr) {
      setError("שגיאה בשמירת התגובה");
      setPosting(false);
      return;
    }
    setDraft("");
    setPosting(false);
    await refresh();
  }

  async function setStatus(next: TaskReviewStatus | null) {
    if (updatingStatus) return;
    setUpdatingStatus(true);
    setError("");
    const nextData = { ...(entry.data || {}) } as Record<string, unknown>;
    if (next) {
      nextData.review_status = next;
    } else {
      delete nextData.review_status;
    }
    const { error: upErr } = await supabase
      .from("workbook_entries")
      .update({ data: nextData })
      .eq("id", entry.id);
    if (upErr) {
      setError("שגיאה בעדכון הסטטוס");
      setUpdatingStatus(false);
      return;
    }
    onStatusChange?.(next);
    if (next === "needs_correction") {
      fetch("/api/email-notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "task_review_requested",
          ventureId,
          description: taskText.slice(0, 200),
        }),
      });
    }
    setUpdatingStatus(false);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-ink/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ביקורת משימה"
        className="fixed inset-y-0 end-0 flex w-full max-w-lg flex-col bg-background shadow-lift"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted-foreground">
              ביקורת משימה{ventureName ? ` · ${ventureName}` : ""}
            </p>
            <h3 className="mt-1 line-clamp-3 text-base font-semibold whitespace-pre-wrap text-foreground">
              {taskText.trim() || "—"}
            </h3>
            {status && (
              <Badge
                variant={status === "needs_correction" ? "warning" : "ink"}
                className="mt-2"
              >
                {status === "needs_correction" ? (
                  <AlertTriangle />
                ) : (
                  <CheckCircle2 />
                )}
                {REVIEW_STATUS_LABEL[status]}
              </Badge>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="סגור"
          >
            <X className="size-5" />
          </Button>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
            <span className="me-1 text-xs text-muted-foreground">סטטוס ביקורת:</span>
            <Button
              type="button"
              size="sm"
              variant={status === "needs_correction" ? "default" : "outline"}
              onClick={() =>
                setStatus(status === "needs_correction" ? null : "needs_correction")
              }
              disabled={updatingStatus}
            >
              <AlertTriangle />
              {status === "needs_correction" ? "ביטול בקשת תיקון" : "סמן כדורש תיקון"}
            </Button>
            {status === "corrected" && (
              <Button
                type="button"
                size="sm"
                variant="brand"
                onClick={() => setStatus(null)}
                disabled={updatingStatus}
              >
                <CheckCircle2 />
                סגירת ביקורת
              </Button>
            )}
            {updatingStatus && (
              <span
                role="status"
                aria-label="מעדכן"
                className="size-4 animate-spin rounded-full border-2 border-gray-400 border-e-transparent"
              />
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <div
              role="alert"
              className="mb-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}
          {loading ? (
            <div role="status" aria-label="טוען" className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2 py-2">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-4" style={{ width: `${80 - i * 15}%` }} />
                </div>
              ))}
            </div>
          ) : comments.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {isAdmin
                ? "אין תגובות עדיין. הוסיפו הערה או בקשת תיקון."
                : "אין תגובות עדיין."}
            </p>
          ) : (
            <ul className="space-y-3">
              {comments.map((c) => {
                const isAdminAuthor = c.author?.role === "admin";
                return (
                  <li
                    key={c.id}
                    className={cn(
                      "rounded-2xl px-3.5 py-2.5",
                      isAdminAuthor ? "bg-warning/20" : "bg-well"
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-foreground">
                        {c.author?.full_name || "משתמש"}
                        {isAdminAuthor && (
                          <span className="ms-1 inline-block text-warning-ink">
                            (אדמין)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatRelativeHe(c.created_at)}
                      </p>
                    </div>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                      {c.content}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-line px-5 py-3">
          <div className="flex items-end gap-2">
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={2}
              placeholder="כתבו הערה או תגובה…"
              aria-label="תגובה"
              className="min-h-16 flex-1 resize-none"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  handlePost();
                }
              }}
            />
            <Button
              type="button"
              onClick={handlePost}
              disabled={!draft.trim()}
              loading={posting}
            >
              {!posting && <Send />}
              שליחה
            </Button>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Ctrl/⌘+Enter לשליחה מהירה
          </p>
        </div>
      </div>
    </div>
  );
}
