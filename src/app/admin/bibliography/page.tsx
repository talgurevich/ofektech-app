"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useId, useRef, useState } from "react";
import type {
  BibliographyEntry,
  BibliographyKind,
  Cohort,
} from "@/lib/types";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, PageHeader, Rows, Section } from "@/components/ui/page";
import { RowsSkeleton } from "@/components/skeletons";
import {
  Library,
  Plus,
  Pencil,
  Trash2,
  X,
  ExternalLink,
  BookOpen,
  FileText,
  Video as VideoIcon,
  Headphones,
  Link2,
  Paperclip,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SELECT_CLASS =
  "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40";

const FILE_INPUT_CLASS =
  "block w-full text-sm text-muted-foreground file:me-3 file:h-8 file:cursor-pointer file:rounded-full file:border-0 file:bg-secondary file:px-3.5 file:text-sm file:font-medium file:text-secondary-foreground hover:file:bg-gray-200 disabled:opacity-50";

const FILE_BUCKET = "bibliography-files";
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_COVER_BYTES = 5 * 1024 * 1024;

type FileMeta = {
  file_url: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  file_mime: string | null;
};

const EMPTY_FILE: FileMeta = {
  file_url: null,
  file_path: null,
  file_name: null,
  file_size: null,
  file_mime: null,
};

type CoverMeta = {
  cover_url: string | null;
  cover_path: string | null;
};

const EMPTY_COVER: CoverMeta = {
  cover_url: null,
  cover_path: null,
};

function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const KIND_OPTIONS: { value: BibliographyKind; label: string }[] = [
  { value: "book", label: "ספר" },
  { value: "article", label: "מאמר" },
  { value: "video", label: "וידאו" },
  { value: "podcast", label: "פודקאסט" },
  { value: "other", label: "אחר" },
];

const KIND_LABELS: Record<BibliographyKind, string> = {
  book: "ספר",
  article: "מאמר",
  video: "וידאו",
  podcast: "פודקאסט",
  other: "אחר",
};

function KindIcon({ kind, className }: { kind: BibliographyKind; className?: string }) {
  switch (kind) {
    case "book":
      return <BookOpen className={className} />;
    case "article":
      return <FileText className={className} />;
    case "video":
      return <VideoIcon className={className} />;
    case "podcast":
      return <Headphones className={className} />;
    default:
      return <Link2 className={className} />;
  }
}

type EntryWithCohort = BibliographyEntry & { cohort?: Cohort | null };

type FormState = {
  cohort_id: string;
  title: string;
  author: string;
  kind: BibliographyKind;
  url: string;
  description: string;
  cover: CoverMeta;
  file: FileMeta;
};

const EMPTY_FORM: FormState = {
  cohort_id: "",
  title: "",
  author: "",
  kind: "book",
  url: "",
  description: "",
  cover: EMPTY_COVER,
  file: EMPTY_FILE,
};

export default function AdminBibliographyPage() {
  const supabase = createClient();
  const [entries, setEntries] = useState<EntryWithCohort[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [filterCohortId, setFilterCohortId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  // True until the first entries query resolves, so the list shows a skeleton
  // instead of popping in.
  const [initialLoading, setInitialLoading] = useState(true);

  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState(EMPTY_FORM);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);

  useEffect(() => {
    loadCohorts();
    loadEntries();
  }, []);

  async function loadCohorts() {
    const { data } = await supabase
      .from("cohorts")
      .select("*")
      .order("created_at", { ascending: true });
    if (data) {
      setCohorts(data);
      const active = data.find((c) => c.is_active);
      if (active) {
        setNewForm((prev) => ({
          ...prev,
          cohort_id: prev.cohort_id || active.id,
        }));
      }
    }
  }

  async function loadEntries() {
    const { data } = await supabase
      .from("bibliography_entries")
      .select("*, cohort:cohorts(id, name, is_active, created_at)")
      .order("created_at", { ascending: false });
    if (data) setEntries(data as EntryWithCohort[]);
    setInitialLoading(false);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newForm.cohort_id || !newForm.title.trim()) return;
    setLoading(true);

    const { error } = await supabase.from("bibliography_entries").insert({
      cohort_id: newForm.cohort_id,
      title: newForm.title.trim(),
      author: newForm.author.trim() || null,
      kind: newForm.kind,
      url: newForm.url.trim() || null,
      description: newForm.description.trim() || null,
      cover_url: newForm.cover.cover_url,
      cover_path: newForm.cover.cover_path,
      file_url: newForm.file.file_url,
      file_path: newForm.file.file_path,
      file_name: newForm.file.file_name,
      file_size: newForm.file.file_size,
      file_mime: newForm.file.file_mime,
    });

    if (error) {
      // Roll back any uploaded objects so we don't leak storage.
      const toRemove = [
        newForm.file.file_path,
        newForm.cover.cover_path,
      ].filter((p): p is string => !!p);
      if (toRemove.length > 0) {
        await supabase.storage.from(FILE_BUCKET).remove(toRemove);
      }
      toast.error(`שגיאה: ${error.message}`);
    } else {
      toast.success("הפריט נוסף");
      const activeId = cohorts.find((c) => c.is_active)?.id || "";
      setNewForm({ ...EMPTY_FORM, cohort_id: activeId });
      setShowNew(false);
    }

    setLoading(false);
    loadEntries();
  }

  function startEdit(entry: EntryWithCohort) {
    setEditingId(entry.id);
    setEditForm({
      cohort_id: entry.cohort_id,
      title: entry.title,
      author: entry.author || "",
      kind: entry.kind,
      url: entry.url || "",
      description: entry.description || "",
      cover: {
        cover_url: entry.cover_url,
        cover_path: entry.cover_path,
      },
      file: {
        file_url: entry.file_url,
        file_path: entry.file_path,
        file_name: entry.file_name,
        file_size: entry.file_size,
        file_mime: entry.file_mime,
      },
    });
  }

  async function saveEdit(id: string) {
    if (!editForm.cohort_id || !editForm.title.trim()) return;
    setLoading(true);

    // Capture OLD paths so we can remove them after the DB update succeeds
    // (only paths we own — entries with cover_url-only have no cover_path).
    const original = entries.find((e) => e.id === id);
    const oldFilePath = original?.file_path || null;
    const oldCoverPath = original?.cover_path || null;
    const newFilePath = editForm.file.file_path;
    const newCoverPath = editForm.cover.cover_path;
    const oldFileToRemove =
      oldFilePath && oldFilePath !== newFilePath ? oldFilePath : null;
    const oldCoverToRemove =
      oldCoverPath && oldCoverPath !== newCoverPath ? oldCoverPath : null;

    const { error } = await supabase
      .from("bibliography_entries")
      .update({
        cohort_id: editForm.cohort_id,
        title: editForm.title.trim(),
        author: editForm.author.trim() || null,
        kind: editForm.kind,
        url: editForm.url.trim() || null,
        description: editForm.description.trim() || null,
        cover_url: editForm.cover.cover_url,
        cover_path: editForm.cover.cover_path,
        file_url: editForm.file.file_url,
        file_path: editForm.file.file_path,
        file_name: editForm.file.file_name,
        file_size: editForm.file.file_size,
        file_mime: editForm.file.file_mime,
      })
      .eq("id", id);

    if (error) {
      // If we'd already uploaded NEW objects, roll them back.
      const rollback = [
        newFilePath && newFilePath !== oldFilePath ? newFilePath : null,
        newCoverPath && newCoverPath !== oldCoverPath ? newCoverPath : null,
      ].filter((p): p is string => !!p);
      if (rollback.length > 0) {
        await supabase.storage.from(FILE_BUCKET).remove(rollback);
      }
      toast.error(`שגיאה: ${error.message}`);
    } else {
      const purge = [oldFileToRemove, oldCoverToRemove].filter(
        (p): p is string => !!p
      );
      if (purge.length > 0) {
        await supabase.storage.from(FILE_BUCKET).remove(purge);
      }
      setEditingId(null);
      toast.success("הפריט עודכן");
    }

    setLoading(false);
    loadEntries();
  }

  async function handleDelete(id: string) {
    if (!confirm("למחוק פריט זה? פעולה זו לא ניתנת לביטול.")) return;

    const original = entries.find((e) => e.id === id);

    const { error } = await supabase
      .from("bibliography_entries")
      .delete()
      .eq("id", id);

    if (error) {
      toast.error(`שגיאה: ${error.message}`);
      loadEntries();
      return;
    }

    const paths = [original?.file_path, original?.cover_path].filter(
      (p): p is string => !!p
    );
    if (paths.length > 0) {
      await supabase.storage.from(FILE_BUCKET).remove(paths);
    }

    toast.success("הפריט נמחק");
    loadEntries();
  }

  const visibleEntries = filterCohortId
    ? entries.filter((e) => e.cohort_id === filterCohortId)
    : entries;

  type Group = {
    key: string;
    title: string;
    isActive: boolean;
    createdAt: string;
    items: EntryWithCohort[];
  };
  const groups: Group[] = (() => {
    if (filterCohortId) {
      const c = cohorts.find((x) => x.id === filterCohortId);
      return [
        {
          key: filterCohortId,
          title: c?.name || "",
          isActive: !!c?.is_active,
          createdAt: c?.created_at || "",
          items: visibleEntries,
        },
      ];
    }
    const map = new Map<string, Group>();
    for (const e of visibleEntries) {
      const cohort = cohorts.find((c) => c.id === e.cohort_id);
      const key = e.cohort_id || "__unassigned__";
      if (!map.has(key)) {
        map.set(key, {
          key,
          title: cohort?.name || e.cohort?.name || "ללא מחזור",
          isActive: !!cohort?.is_active,
          createdAt: cohort?.created_at || "",
          items: [],
        });
      }
      map.get(key)!.items.push(e);
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return (b.createdAt || "").localeCompare(a.createdAt || "");
    });
  })();

  const showCohortHeaders = !filterCohortId && groups.length > 1;

  return (
    <>
      <PageHeader
        title="ניהול ביבליוגרפיה"
        description="חומרי קריאה, צפייה והאזנה למחזורים."
        actions={
          <Button
            onClick={() => setShowNew((v) => !v)}
            aria-expanded={showNew}
          >
            <Plus />
            פריט חדש
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterCohortId}
            onChange={(e) => setFilterCohortId(e.target.value)}
            aria-label="סינון לפי מחזור"
            className={cn(SELECT_CLASS, "w-auto")}
          >
            <option value="">כל המחזורים</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {!initialLoading && (
            <span className="tabular ms-auto text-sm text-muted-foreground">
              {visibleEntries.length} פריטים
            </span>
          )}
        </div>
      </PageHeader>

      {/* New entry form */}
      {showNew && (
        <div className="mb-10 rounded-2xl bg-well p-5 md:p-6">
          <h2 className="mb-5 text-lg font-semibold text-foreground">פריט חדש</h2>
          <EntryForm
            form={newForm}
            setForm={setNewForm}
            cohorts={cohorts}
            onSubmit={handleCreate}
            onCancel={() => setShowNew(false)}
            submitting={loading}
            submitLabel="הוספת פריט"
          />
        </div>
      )}

      {/* List */}
      {initialLoading ? (
        <RowsSkeleton rows={6} />
      ) : visibleEntries.length === 0 ? (
        <EmptyState
          icon={Library}
          title="אין פריטים"
          description={
            entries.length === 0
              ? "הוסיפו ספר, מאמר, סרטון או פודקאסט כדי שיופיעו ליזמים בספרייה."
              : "אין פריטים במחזור שנבחר. בחרו מחזור אחר או הוסיפו פריט חדש."
          }
        />
      ) : (
        <div>
        {groups.map((group) => (
          <Section
            key={group.key}
            title={
              showCohortHeaders ? (
                <span className="flex flex-wrap items-center gap-2">
                  {group.title}
                  {group.isActive && <Badge variant="success">פעיל</Badge>}
                  <span className="tabular text-sm font-normal text-muted-foreground">
                    {group.items.length}
                  </span>
                </span>
              ) : undefined
            }
          >
            <Rows>
              {group.items.map((entry) =>
                editingId === entry.id ? (
                  <div key={entry.id} className="py-4">
                    <div className="rounded-2xl bg-well p-5 md:p-6">
                      <EntryForm
                        form={editForm}
                        setForm={setEditForm}
                        cohorts={cohorts}
                        onSubmit={(e) => {
                          e.preventDefault();
                          saveEdit(entry.id);
                        }}
                        onCancel={() => setEditingId(null)}
                        submitting={loading}
                        submitLabel="שמירת שינויים"
                      />
                    </div>
                  </div>
                ) : (
                  <div key={entry.id} className="flex items-start gap-4 py-4">
                    {entry.cover_url ? (
                      <img
                        src={entry.cover_url}
                        alt=""
                        className="size-14 shrink-0 rounded-xl bg-well object-cover"
                      />
                    ) : (
                      <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-well">
                        <KindIcon
                          kind={entry.kind}
                          className="size-6 text-gray-400"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                        {entry.title}
                        <Badge variant="ink">
                          <KindIcon kind={entry.kind} />
                          {KIND_LABELS[entry.kind] || entry.kind}
                        </Badge>
                        {!filterCohortId && entry.cohort && (
                          <Badge variant="secondary">{entry.cohort.name}</Badge>
                        )}
                      </p>
                      {entry.author && (
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {entry.author}
                        </p>
                      )}
                      {entry.description && (
                        <p className="mt-1.5 max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                          {entry.description}
                        </p>
                      )}
                      {(entry.url || entry.file_url) && (
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                          {entry.url && (
                            <a
                              href={entry.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-sm text-brand-ink hover:underline"
                            >
                              <ExternalLink className="size-3.5" />
                              קישור
                            </a>
                          )}
                          {entry.file_url && (
                            <a
                              href={entry.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-w-0 items-center gap-1.5 text-sm text-brand-ink hover:underline"
                            >
                              <Paperclip className="size-3.5 shrink-0" />
                              <span className="truncate">
                                {entry.file_name || "קובץ מצורף"}
                              </span>
                              {entry.file_size && (
                                <span dir="ltr" className="tabular text-muted-foreground">
                                  ({formatBytes(entry.file_size)})
                                </span>
                              )}
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => startEdit(entry)}
                        title="עריכה"
                        aria-label={`עריכת ${entry.title}`}
                        className="text-muted-foreground"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDelete(entry.id)}
                        title="מחיקה"
                        aria-label={`מחיקת ${entry.title}`}
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                )
              )}
            </Rows>
          </Section>
        ))}
        </div>
      )}
    </>
  );
}

function EntryForm({
  form,
  setForm,
  cohorts,
  onSubmit,
  onCancel,
  submitting,
  submitLabel,
}: {
  form: FormState;
  setForm: (f: FormState) => void;
  cohorts: Cohort[];
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  submitting: boolean;
  submitLabel: string;
}) {
  const supabase = createClient();
  const uid = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [coverUploading, setCoverUploading] = useState(false);
  const [coverError, setCoverError] = useState("");

  async function handleCoverChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverError("");

    if (!file.type.startsWith("image/")) {
      setCoverError("יש לבחור קובץ תמונה");
      e.target.value = "";
      return;
    }
    if (file.size === 0) {
      setCoverError("הקובץ ריק");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setCoverError(
        `התמונה גדולה מ-${Math.round(MAX_COVER_BYTES / (1024 * 1024))} MB`
      );
      e.target.value = "";
      return;
    }

    setCoverUploading(true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `covers/${Date.now()}-${safeName}`;

    const { error: uploadErr } = await supabase.storage
      .from(FILE_BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadErr) {
      setCoverError(uploadErr.message);
      setCoverUploading(false);
      e.target.value = "";
      return;
    }

    // Drop any previous staged-but-unsaved cover from storage.
    if (form.cover.cover_path) {
      await supabase.storage.from(FILE_BUCKET).remove([form.cover.cover_path]);
    }

    const { data: pub } = supabase.storage.from(FILE_BUCKET).getPublicUrl(path);
    setForm({
      ...form,
      cover: { cover_url: pub.publicUrl, cover_path: path },
    });
    setCoverUploading(false);
    e.target.value = "";
  }

  function clearCover() {
    // Same rationale as clearFile: don't actually delete from storage here;
    // saveEdit reconciles based on what the DB row ends up referencing.
    setForm({ ...form, cover: EMPTY_COVER });
    if (coverInputRef.current) coverInputRef.current.value = "";
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");

    if (file.size === 0) {
      setUploadError("הקובץ ריק");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setUploadError(
        `הקובץ גדול מ-${Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB`
      );
      e.target.value = "";
      return;
    }

    setUploading(true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${Date.now()}-${safeName}`;

    const { error: uploadErr } = await supabase.storage
      .from(FILE_BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadErr) {
      setUploadError(uploadErr.message);
      setUploading(false);
      e.target.value = "";
      return;
    }

    // If a previous staged-but-unsaved upload exists on this form, drop it
    // from storage now to avoid leaking a file the user replaced.
    if (form.file.file_path) {
      await supabase.storage.from(FILE_BUCKET).remove([form.file.file_path]);
    }

    const { data: pub } = supabase.storage.from(FILE_BUCKET).getPublicUrl(path);
    setForm({
      ...form,
      file: {
        file_url: pub.publicUrl,
        file_path: path,
        file_name: file.name,
        file_size: file.size,
        file_mime: file.type || null,
      },
    });
    setUploading(false);
    e.target.value = "";
  }

  function clearFile() {
    // Don't actually remove from storage here — the file may already belong
    // to a saved entry, and the user might cancel the edit. Real cleanup
    // happens in saveEdit when the DB row no longer references the path.
    setForm({ ...form, file: EMPTY_FILE });
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="grid grid-cols-1 gap-x-4 gap-y-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${uid}-cohort`}>מחזור *</Label>
          <select
            id={`${uid}-cohort`}
            value={form.cohort_id}
            onChange={(e) => setForm({ ...form, cohort_id: e.target.value })}
            required
            className={SELECT_CLASS}
          >
            <option value="">בחר מחזור</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.is_active ? " (פעיל)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${uid}-kind`}>סוג</Label>
          <select
            id={`${uid}-kind`}
            value={form.kind}
            onChange={(e) =>
              setForm({ ...form, kind: e.target.value as BibliographyKind })
            }
            className={SELECT_CLASS}
          >
            {KIND_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${uid}-title`}>כותרת *</Label>
        <Input
          id={`${uid}-title`}
          type="text"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          required
          placeholder="כותרת הפריט"
        />
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${uid}-author`}>מחבר/מקור</Label>
          <Input
            id={`${uid}-author`}
            type="text"
            value={form.author}
            onChange={(e) => setForm({ ...form, author: e.target.value })}
            placeholder="שם המחבר או מקור"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${uid}-url`}>קישור</Label>
          <Input
            id={`${uid}-url`}
            type="url"
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            placeholder="https://"
            dir="ltr"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${uid}-cover`}>תמונת כריכה</Label>
          {form.cover.cover_url ? (
            <div className="flex items-center gap-3 rounded-xl bg-background px-3 py-2">
              <img
                src={form.cover.cover_url}
                alt=""
                className="size-12 rounded-lg bg-well object-cover"
              />
              <span className="flex-1 text-sm text-muted-foreground">
                {form.cover.cover_path
                  ? "תמונה הועלתה"
                  : "תמונה חיצונית (URL ישן)"}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={clearCover}
                title="הסר תמונה"
                aria-label="הסר תמונה"
                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <X />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input
                id={`${uid}-cover`}
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={handleCoverChange}
                disabled={coverUploading}
                className={FILE_INPUT_CLASS}
              />
              {coverUploading && <UploadSpinner />}
            </div>
          )}
          {coverError && (
            <p role="alert" className="text-xs text-destructive">
              {coverError}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            עד {Math.round(MAX_COVER_BYTES / (1024 * 1024))} MB. תמונה בלבד.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${uid}-file`}>קובץ מצורף</Label>
          {form.file.file_url && form.file.file_name ? (
            <div className="flex items-center gap-2 rounded-xl bg-background px-3 py-2">
              <Paperclip className="size-4 shrink-0 text-gray-400" />
              <a
                href={form.file.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 truncate text-sm text-brand-ink hover:underline"
                dir="ltr"
              >
                {form.file.file_name}
              </a>
              {form.file.file_size && (
                <span dir="ltr" className="tabular shrink-0 text-xs text-muted-foreground">
                  {formatBytes(form.file.file_size)}
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={clearFile}
                title="הסר קובץ"
                aria-label="הסר קובץ"
                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <X />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input
                id={`${uid}-file`}
                ref={fileInputRef}
                type="file"
                onChange={handleFileChange}
                disabled={uploading}
                className={FILE_INPUT_CLASS}
              />
              {uploading && <UploadSpinner />}
            </div>
          )}
          {uploadError && (
            <p role="alert" className="text-xs text-destructive">
              {uploadError}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            עד {Math.round(MAX_FILE_BYTES / (1024 * 1024))} MB. כל פורמט.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${uid}-description`}>תיאור</Label>
        <Textarea
          id={`${uid}-description`}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="תיאור קצר (אופציונלי)"
          rows={3}
        />
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="submit"
          disabled={uploading || coverUploading}
          loading={submitting}
        >
          {submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          ביטול
        </Button>
      </div>
    </form>
  );
}

function UploadSpinner() {
  return (
    <span
      role="status"
      aria-label="מעלה"
      className="size-4 shrink-0 animate-spin rounded-full border-2 border-brand-ink border-e-transparent"
    />
  );
}
