"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Section, Rows } from "@/components/ui/page";
import {
  Trash2,
  Pencil,
  Check,
  CheckCircle2,
  RotateCcw,
  Info,
  AlertTriangle,
  Flame,
} from "lucide-react";
import { toast } from "sonner";
import { cn, formatRelativeHe } from "@/lib/utils";
import type { AdminVentureNote, AdminNoteSeverity } from "@/lib/types";

const SEVERITY_META: Record<
  AdminNoteSeverity,
  {
    label: string;
    variant: "secondary" | "warning" | "destructive";
    chip: string;
    icon: typeof Info;
  }
> = {
  info: {
    label: "מידע",
    variant: "secondary",
    chip: "bg-secondary text-secondary-foreground",
    icon: Info,
  },
  watch: {
    label: "מעקב",
    variant: "warning",
    chip: "bg-warning/20 text-warning-ink",
    icon: AlertTriangle,
  },
  blocker: {
    label: "חוסם",
    variant: "destructive",
    chip: "bg-destructive/10 text-destructive",
    icon: Flame,
  },
};

const SEVERITIES: AdminNoteSeverity[] = ["info", "watch", "blocker"];

export function AdminNotesCard({
  ventureId,
  initialNotes,
}: {
  ventureId: string;
  initialNotes: AdminVentureNote[];
}) {
  const router = useRouter();
  const [notes, setNotes] = useState<AdminVentureNote[]>(initialNotes);
  const [content, setContent] = useState("");
  const [severity, setSeverity] = useState<AdminNoteSeverity>("info");
  const [showResolved, setShowResolved] = useState(false);
  const [loading, setLoading] = useState(false);

  // Per-note inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editSeverity, setEditSeverity] = useState<AdminNoteSeverity>("info");

  async function handleCreate(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/venture-notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venture_id: ventureId,
          content: trimmed,
          severity,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "שגיאה ביצירת הערה");
      setNotes((prev) => [json.note, ...prev]);
      setContent("");
      setSeverity("info");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "שגיאה");
    } finally {
      setLoading(false);
    }
  }

  async function patchNote(id: string, payload: Record<string, unknown>) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/venture-notes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "שגיאה");
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, ...(json.note as AdminVentureNote) } : n))
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "שגיאה");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("למחוק את ההערה?")) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/venture-notes/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || "שגיאה במחיקת הערה");
      }
      setNotes((prev) => prev.filter((n) => n.id !== id));
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "שגיאה");
    } finally {
      setLoading(false);
    }
  }

  function startEdit(note: AdminVentureNote) {
    setEditingId(note.id);
    setEditContent(note.content);
    setEditSeverity(note.severity);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditContent("");
    setEditSeverity("info");
  }

  async function saveEdit(id: string) {
    const trimmed = editContent.trim();
    if (!trimmed) return;
    await patchNote(id, { content: trimmed, severity: editSeverity });
    cancelEdit();
  }

  const open = notes.filter((n) => !n.resolved_at);
  const resolved = notes.filter((n) => n.resolved_at);
  const visibleNotes = showResolved ? notes : open;

  function severityPicker(
    value: AdminNoteSeverity,
    onPick: (s: AdminNoteSeverity) => void
  ) {
    return (
      <div className="flex items-center gap-1.5" role="group" aria-label="חומרה">
        {SEVERITIES.map((s) => {
          const meta = SEVERITY_META[s];
          const Icon = meta.icon;
          const active = value === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={active}
              onClick={() => onPick(s)}
              className={cn(
                "inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors",
                active
                  ? cn("border-transparent", meta.chip)
                  : "border-input bg-background text-muted-foreground hover:bg-muted"
              )}
            >
              <Icon className="size-3" />
              {meta.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <Section
      id="admin-notes"
      className="scroll-mt-24"
      title={
        <span className="inline-flex flex-wrap items-center gap-2">
          הערות אדמין
          {open.length > 0 && <Badge variant="warning">{open.length} פתוחות</Badge>}
        </span>
      }
      description="הערות פנימיות לצוות בלבד, לא נראות ליזמים או למנטורים"
      action={
        resolved.length > 0 && (
          <Button
            type="button"
            variant="link"
            onClick={() => setShowResolved((v) => !v)}
          >
            {showResolved ? "הסתר טופלו" : `הצג ${resolved.length} שטופלו`}
          </Button>
        )
      }
    >
      {/* New note form */}
      <form onSubmit={handleCreate} className="space-y-3 rounded-2xl bg-well p-4">
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              handleCreate();
            }
          }}
          placeholder="כתבו הערה על המיזם... (⌘+Enter לשליחה)"
          aria-label="הערה חדשה"
          rows={2}
          disabled={loading}
          className="min-h-16 bg-background"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {severityPicker(severity, setSeverity)}
          <Button type="submit" size="sm" loading={loading} disabled={!content.trim()}>
            הוסף הערה
          </Button>
        </div>
      </form>

      {/* Notes list */}
      {visibleNotes.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          {open.length === 0 ? "אין הערות פתוחות" : "אין הערות להצגה"}
        </p>
      ) : (
        <Rows className="mt-4">
          {visibleNotes.map((note) => {
            const meta = SEVERITY_META[note.severity];
            const Icon = meta.icon;
            const isEditing = editingId === note.id;
            const isResolved = !!note.resolved_at;

            return (
              <div key={note.id} className="py-3">
                {isEditing ? (
                  <div className="space-y-2">
                    <Textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      aria-label="עריכת הערה"
                      rows={2}
                      className="min-h-16"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {severityPicker(editSeverity, setEditSeverity)}
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => saveEdit(note.id)}
                          disabled={loading || !editContent.trim()}
                        >
                          <Check />
                          שמירת שינויים
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={cancelEdit}
                        >
                          ביטול
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={cn("space-y-1.5", isResolved && "opacity-70")}>
                    <div className="flex items-start gap-2.5">
                      <Badge variant={meta.variant} className="mt-0.5">
                        <Icon />
                        {meta.label}
                      </Badge>
                      <p
                        className={cn(
                          "flex-1 text-sm whitespace-pre-wrap",
                          isResolved
                            ? "text-muted-foreground line-through"
                            : "text-foreground"
                        )}
                      >
                        {note.content}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">
                        {note.author?.full_name || "אדמין"} ·{" "}
                        {formatRelativeHe(note.created_at)}
                        {note.updated_at !== note.created_at && " (נערך)"}
                        {isResolved && note.resolved_at && (
                          <>
                            {" · "}
                            טופל {formatRelativeHe(note.resolved_at)}
                          </>
                        )}
                      </p>
                      <div className="flex items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          className={isResolved ? "text-muted-foreground" : "text-brand-ink"}
                          onClick={() => patchNote(note.id, { resolved: !isResolved })}
                          disabled={loading}
                        >
                          {isResolved ? (
                            <>
                              <RotateCcw />
                              פתח שוב
                            </>
                          ) : (
                            <>
                              <CheckCircle2 />
                              סמן שטופל
                            </>
                          )}
                        </Button>
                        {!isResolved && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            className="text-muted-foreground"
                            onClick={() => startEdit(note)}
                            aria-label="עריכת הערה"
                            title="עריכת הערה"
                          >
                            <Pencil />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => handleDelete(note.id)}
                          aria-label="מחיקת הערה"
                          title="מחיקת הערה"
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </Rows>
      )}
    </Section>
  );
}
