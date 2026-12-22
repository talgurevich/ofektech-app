"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { WorkbookTaskFile } from "@/lib/types";
import {
  X,
  Upload,
  Trash2,
  File as FileIcon,
  Image as ImageIcon,
  Film,
  Music,
  FileText,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const BUCKET = "workbook-task-files";
export const MAX_FILES_PER_TASK = 5;
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

interface Props {
  entryId: string;
  ventureId: string;
  open: boolean;
  onClose: () => void;
  onCountChange?: (count: number) => void;
  readOnly?: boolean;
}

function formatSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function iconForFile(mime: string | null) {
  const m = (mime || "").toLowerCase();
  if (m.startsWith("image/")) return ImageIcon;
  if (m.startsWith("video/")) return Film;
  if (m.startsWith("audio/")) return Music;
  if (m.includes("pdf") || m.includes("text")) return FileText;
  return FileIcon;
}

export function TaskFilesModal({
  entryId,
  ventureId,
  open,
  onClose,
  onCountChange,
  readOnly = false,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [files, setFiles] = useState<WorkbookTaskFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("workbook_task_files")
      .select("*")
      .eq("entry_id", entryId)
      .order("created_at", { ascending: true });
    const list = (data as WorkbookTaskFile[]) || [];
    setFiles(list);
    setLoading(false);
    onCountChange?.(list.length);
  }, [supabase, entryId, onCountChange]);

  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  async function handleDownload(f: WorkbookTaskFile) {
    const { data, error: e } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(f.storage_path, 3600, { download: f.file_name });
    if (e || !data?.signedUrl) {
      setError(e?.message || "שגיאה בהורדה");
      return;
    }
    window.open(data.signedUrl, "_blank");
  }

  async function handleUpload(selected: FileList | null) {
    if (!selected || selected.length === 0) return;
    setError("");

    const candidates = Array.from(selected);
    if (files.length + candidates.length > MAX_FILES_PER_TASK) {
      setError(`מותר עד ${MAX_FILES_PER_TASK} קבצים למשימה`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    const tooBig = candidates.find((f) => f.size > MAX_FILE_BYTES);
    if (tooBig) {
      setError(`הקובץ "${tooBig.name}" גדול מ-10MB`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setBusy(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("נדרשת התחברות");
      setBusy(false);
      return;
    }

    for (const file of candidates) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `venture/${ventureId}/${entryId}/${crypto.randomUUID()}-${safeName}`;
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type || undefined,
        });
      if (upErr) {
        setError(upErr.message);
        setBusy(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
      const { error: insErr } = await supabase
        .from("workbook_task_files")
        .insert({
          entry_id: entryId,
          bulk_task_id: null,
          file_name: file.name,
          storage_path: path,
          mime_type: file.type || null,
          size_bytes: file.size,
          uploaded_by: user.id,
        });
      if (insErr) {
        // Roll back the uploaded object so we don't leak it
        await supabase.storage.from(BUCKET).remove([path]);
        setError(insErr.message);
        setBusy(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
    await refresh();
    setBusy(false);
  }

  async function handleDelete(f: WorkbookTaskFile) {
    if (!confirm(`למחוק את הקובץ "${f.file_name}"?`)) return;
    setBusy(true);
    setError("");

    const { error: delErr } = await supabase
      .from("workbook_task_files")
      .delete()
      .eq("id", f.id);
    if (delErr) {
      setError(delErr.message);
      setBusy(false);
      return;
    }

    // Storage cleanup: only remove the object when we know this row was the
    // sole reference. Per-venture uploads (bulk_task_id null) use a
    // UUID-unique path, so removing the row makes the object orphaned and
    // safe to delete. Admin-broadcast files share one path across many
    // venture rows that RLS hides from this client — leave that cleanup to
    // the admin bulk-delete route (which runs with admin RLS).
    if (f.bulk_task_id === null) {
      await supabase.storage.from(BUCKET).remove([f.storage_path]);
    }

    await refresh();
    setBusy(false);
  }

  if (!open) return null;

  const full = files.length >= MAX_FILES_PER_TASK;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-files-title"
        className="w-full max-w-lg animate-page-in rounded-2xl bg-background p-6 shadow-lift"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        <div className="flex items-center justify-between gap-3">
          <h3
            id="task-files-title"
            className="text-lg font-semibold text-foreground"
          >
            קבצים מצורפים
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="סגירה"
            className="-me-2 text-muted-foreground"
          >
            <X />
          </Button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="mt-4">
          {loading ? (
            <div className="rows border-y border-line" role="status" aria-label="טוען">
              {[0, 1].map((i) => (
                <div key={i} className="flex items-center gap-3 py-3">
                  <Skeleton className="size-5 rounded-md" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
              ))}
            </div>
          ) : files.length === 0 ? (
            <p className="border-y border-line py-6 text-center text-sm text-muted-foreground">
              {readOnly
                ? "אין קבצים מצורפים למשימה הזו"
                : "אין קבצים מצורפים עדיין. אפשר להוסיף כאן למטה."}
            </p>
          ) : (
            <ul className="rows border-y border-line">
              {files.map((f) => {
                const Icon = iconForFile(f.mime_type);
                return (
                  <li key={f.id} className="flex items-center gap-3 py-2.5">
                    <Icon className="size-5 shrink-0 text-gray-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-foreground">
                        {f.file_name}
                      </div>
                      <div className="tabular text-xs text-muted-foreground" dir="ltr">
                        {formatSize(f.size_bytes)}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDownload(f)}
                      disabled={busy}
                      title="הורדה"
                      aria-label="הורדה"
                      className="text-muted-foreground"
                    >
                      <Download />
                    </Button>
                    {!readOnly && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDelete(f)}
                        disabled={busy}
                        title="מחיקה"
                        aria-label="מחיקה"
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {!readOnly && (
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button
              type="button"
              variant="outline"
              loading={busy}
              disabled={full}
              onClick={() => fileInputRef.current?.click()}
            >
              {!busy && <Upload />}
              הוספת קבצים
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => handleUpload(e.target.files)}
              disabled={busy || full}
            />
            <p className="text-xs text-muted-foreground">
              עד {MAX_FILES_PER_TASK} קבצים, עד 10MB לקובץ
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
