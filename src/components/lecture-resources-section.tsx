"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { LectureResource } from "@/lib/types";
import {
  ExternalLink,
  FileText,
  Upload,
  Link as LinkIcon,
  Trash2,
  File as FileIcon,
  Image as ImageIcon,
  Film,
  Music,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

interface Props {
  lectureId: string;
  editable?: boolean;
  className?: string;
}

const BUCKET = "lecture-resources";

function formatSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function iconForResource(r: LectureResource) {
  if (r.kind === "link") return LinkIcon;
  const m = (r.mime_type || "").toLowerCase();
  if (m.startsWith("image/")) return ImageIcon;
  if (m.startsWith("video/")) return Film;
  if (m.startsWith("audio/")) return Music;
  if (m.includes("pdf") || m.includes("text")) return FileText;
  return FileIcon;
}

export function LectureResourcesSection({
  lectureId,
  editable = false,
  className,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [resources, setResources] = useState<LectureResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [fileTitle, setFileTitle] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("lecture_resources")
        .select("*")
        .eq("lecture_id", lectureId)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true });
      if (!cancelled) {
        setResources((data as LectureResource[]) || []);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, lectureId]);

  async function refresh() {
    const { data } = await supabase
      .from("lecture_resources")
      .select("*")
      .eq("lecture_id", lectureId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });
    setResources((data as LectureResource[]) || []);
  }

  function nextPosition(): number {
    return resources.reduce((m, r) => Math.max(m, r.position), -1) + 1;
  }

  async function addLink() {
    if (!linkTitle.trim() || !linkUrl.trim()) return;
    setBusy(true);
    setError("");
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("נדרשת התחברות");
      setBusy(false);
      return;
    }
    const url = linkUrl.trim().startsWith("http")
      ? linkUrl.trim()
      : `https://${linkUrl.trim()}`;
    const { error: insertErr } = await supabase
      .from("lecture_resources")
      .insert({
        lecture_id: lectureId,
        kind: "link",
        title: linkTitle.trim(),
        url,
        position: nextPosition(),
        created_by: user.id,
      });
    if (insertErr) setError(insertErr.message);
    else {
      fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "lecture_resource",
          description: `קישור חדש בהרצאה: "${linkTitle.trim()}" → ${url}`,
        }),
      });
      setLinkTitle("");
      setLinkUrl("");
      await refresh();
      toast.success("הקישור נוסף");
    }
    setBusy(false);
  }

  async function uploadFile(file: File) {
    setBusy(true);
    setError("");
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("נדרשת התחברות");
      setBusy(false);
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `lectures/${lectureId}/${Date.now()}-${safeName}`;

    const { error: uploadErr } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadErr) {
      setError(uploadErr.message);
      setBusy(false);
      return;
    }

    const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);

    const { error: insertErr } = await supabase
      .from("lecture_resources")
      .insert({
        lecture_id: lectureId,
        kind: "file",
        title: fileTitle.trim() || file.name,
        url: pub.publicUrl,
        storage_path: path,
        mime_type: file.type || null,
        size_bytes: file.size,
        position: nextPosition(),
        created_by: user.id,
      });

    if (insertErr) {
      // Roll back the storage object so we don't leak it.
      await supabase.storage.from(BUCKET).remove([path]);
      setError(insertErr.message);
      setBusy(false);
      return;
    }

    fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "lecture_resource",
        description: `קובץ חדש בהרצאה: "${fileTitle.trim() || file.name}" (${(file.size / 1024).toFixed(0)} KB)`,
      }),
    });

    setFileTitle("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    await refresh();
    toast.success("הקובץ הועלה");
    setBusy(false);
  }

  async function remove(r: LectureResource) {
    if (!confirm(`למחוק "${r.title}"?`)) return;
    setBusy(true);
    setError("");
    if (r.kind === "file" && r.storage_path) {
      await supabase.storage.from(BUCKET).remove([r.storage_path]);
    }
    const { error: delErr } = await supabase
      .from("lecture_resources")
      .delete()
      .eq("id", r.id);
    if (delErr) setError(delErr.message);
    else {
      await refresh();
      toast.success("החומר נמחק");
    }
    setBusy(false);
  }

  return (
    <div className={cn("space-y-4", className)}>
      {loading ? (
        <div role="status" aria-label="טוען" className="space-y-2.5 py-1">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ) : resources.length === 0 ? (
        <p className="text-sm text-muted-foreground">אין חומרים מצורפים</p>
      ) : (
        <ul className="rows border-y border-line">
          {resources.map((r) => {
            const Icon = iconForResource(r);
            return (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <Icon className="size-4 shrink-0 text-gray-400" />
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1 truncate text-sm font-medium text-foreground transition-colors hover:text-brand-ink"
                >
                  {r.title}
                </a>
                {r.kind === "file" && r.size_bytes ? (
                  <span className="tabular shrink-0 text-xs text-gray-500">
                    {formatSize(r.size_bytes)}
                  </span>
                ) : null}
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 text-gray-400 transition-colors hover:text-brand-ink"
                  title="פתיחה בלשונית חדשה"
                  aria-label={`פתיחת ${r.title} בלשונית חדשה`}
                >
                  <ExternalLink className="size-4" />
                </a>
                {editable && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => remove(r)}
                    disabled={busy}
                    className="text-gray-400 hover:text-destructive"
                    title="מחיקה"
                    aria-label={`מחיקת ${r.title}`}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editable && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Input
              type="text"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="שם הקישור"
              aria-label="שם הקישור"
              className="bg-background"
            />
            <Input
              type="url"
              dir="ltr"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              aria-label="כתובת הקישור"
              className="bg-background"
            />
            <Button
              type="button"
              variant="outline"
              onClick={addLink}
              disabled={busy || !linkTitle.trim() || !linkUrl.trim()}
            >
              <LinkIcon />
              הוספת קישור
            </Button>
          </div>

          <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_auto]">
            <Input
              type="text"
              value={fileTitle}
              onChange={(e) => setFileTitle(e.target.value)}
              placeholder="שם תצוגה לקובץ (לא חובה, ברירת המחדל היא שם הקובץ)"
              aria-label="שם תצוגה לקובץ"
              className="bg-background"
            />
            <label
              className={cn(
                buttonVariants({ variant: "outline" }),
                busy && "pointer-events-none opacity-50"
              )}
            >
              {busy ? (
                <span
                  aria-hidden
                  className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-e-transparent"
                />
              ) : (
                <Upload />
              )}
              העלאת קובץ
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadFile(f);
                }}
              />
            </label>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
      )}
    </div>
  );
}
