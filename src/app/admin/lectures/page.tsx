"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import type { Lecture, Cohort } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, PageHeader, Rows, Section } from "@/components/ui/page";
import { RowsSkeleton } from "@/components/skeletons";
import { LectureResourcesSection } from "@/components/lecture-resources-section";
import {
  Mic2,
  Pencil,
  Plus,
  Trash2,
  MapPin,
  Video as VideoIcon,
  FileText,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SELECT_CLASS =
  "h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40";

function Field({
  id,
  label,
  className,
  children,
}: {
  id: string;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

/** The lecture fields, shared by the "new lecture" and inline edit forms. */
function LectureFields({
  idPrefix,
  form,
  onChange,
  cohorts,
  required,
  locationFallback,
}: {
  idPrefix: string;
  form: Partial<Lecture>;
  onChange: (next: Partial<Lecture>) => void;
  cohorts: Cohort[];
  /** Marks the mandatory fields with an asterisk. */
  required?: boolean;
  locationFallback: string;
}) {
  const star = required ? " *" : "";
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
      <Field id={id("cohort")} label={`מחזור${star}`}>
        <select
          id={id("cohort")}
          value={form.cohort_id ?? ""}
          onChange={(e) => onChange({ ...form, cohort_id: e.target.value })}
          className={cn(SELECT_CLASS, "w-full")}
        >
          <option value="">בחרו מחזור</option>
          {cohorts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.is_active ? " · פעיל" : ""}
            </option>
          ))}
        </select>
      </Field>
      <Field id={id("number")} label="מספר">
        <Input
          id={id("number")}
          type="number"
          value={form.lecture_number ?? ""}
          onChange={(e) =>
            onChange({ ...form, lecture_number: Number(e.target.value) || null })
          }
          dir="ltr"
        />
      </Field>
      <Field id={id("title")} label={`שם ההרצאה${star}`}>
        <Input
          id={id("title")}
          type="text"
          value={form.title ?? ""}
          onChange={(e) => onChange({ ...form, title: e.target.value })}
        />
      </Field>
      <Field id={id("date")} label={`תאריך${star}`}>
        <Input
          id={id("date")}
          type="date"
          value={form.scheduled_date ?? ""}
          onChange={(e) => onChange({ ...form, scheduled_date: e.target.value })}
          dir="ltr"
        />
      </Field>
      <Field id={id("start")} label="שעת התחלה">
        <Input
          id={id("start")}
          type="time"
          value={form.start_time ?? ""}
          onChange={(e) => onChange({ ...form, start_time: e.target.value })}
          dir="ltr"
        />
      </Field>
      <Field id={id("end")} label="שעת סיום">
        <Input
          id={id("end")}
          type="time"
          value={form.end_time ?? ""}
          onChange={(e) => onChange({ ...form, end_time: e.target.value })}
          dir="ltr"
        />
      </Field>
      <Field id={id("location")} label="מיקום">
        <select
          id={id("location")}
          value={form.location ?? locationFallback}
          onChange={(e) => onChange({ ...form, location: e.target.value })}
          className={cn(SELECT_CLASS, "w-full")}
        >
          <option value="זום">זום</option>
          <option value="פרונטלי">פרונטלי</option>
          <option value="PWC">PWC</option>
        </select>
      </Field>
      <Field id={id("lecturer")} label="מרצה">
        <Input
          id={id("lecturer")}
          type="text"
          value={form.lecturer ?? ""}
          onChange={(e) => onChange({ ...form, lecturer: e.target.value })}
        />
      </Field>
      <Field
        id={id("description")}
        label="תיאור"
        className="sm:col-span-2 lg:col-span-3"
      >
        <Textarea
          id={id("description")}
          value={form.description ?? ""}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
          rows={2}
          className="min-h-16"
        />
      </Field>
      <Field id={id("recording")} label="קישור להקלטה" className="lg:col-span-2">
        <Input
          id={id("recording")}
          type="url"
          value={form.recording_url ?? ""}
          onChange={(e) => onChange({ ...form, recording_url: e.target.value })}
          dir="ltr"
          placeholder="https://..."
        />
      </Field>
      <Field id={id("presentation")} label="קישור למצגת">
        <Input
          id={id("presentation")}
          type="url"
          value={form.presentation_url ?? ""}
          onChange={(e) => onChange({ ...form, presentation_url: e.target.value })}
          dir="ltr"
          placeholder="https://..."
        />
      </Field>
    </div>
  );
}

export default function AdminLecturesPage() {
  const supabase = createClient();
  const [lectures, setLectures] = useState<(Lecture & { cohort?: { name: string } | null })[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [filterCohortId, setFilterCohortId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  // True until the first lectures query resolves, so the list shows a skeleton
  // instead of popping in.
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Lecture>>({});
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState<Partial<Lecture>>({ location: "זום" });

  useEffect(() => {
    loadCohorts();
    loadLectures();
  }, []);

  async function loadCohorts() {
    const { data } = await supabase
      .from("cohorts")
      .select("*")
      .order("created_at", { ascending: true });
    if (data) {
      setCohorts(data);
      // Default new-lecture form to the active cohort.
      const active = data.find((c) => c.is_active);
      if (active) {
        setNewForm((prev) => ({ ...prev, cohort_id: prev.cohort_id ?? active.id }));
      }
    }
  }

  async function loadLectures() {
    const { data } = await supabase
      .from("lectures")
      .select("*, cohort:cohorts(name)")
      .order("lecture_number", { ascending: true });
    if (data) setLectures(data as (Lecture & { cohort?: { name: string } | null })[]);
    setInitialLoading(false);
  }

  const visibleLectures = filterCohortId
    ? lectures.filter((l) => l.cohort_id === filterCohortId)
    : lectures;

  // When no cohort filter is applied, group lectures by cohort so they don't
  // interleave by lecture_number. Active cohort first, then by name.
  type CohortGroup = {
    key: string;
    title: string;
    isActive: boolean;
    lectures: (Lecture & { cohort?: { name: string } | null })[];
  };
  const groupedLectures: CohortGroup[] = (() => {
    if (filterCohortId) {
      // Single cohort selected — render flat (no header).
      return [
        {
          key: filterCohortId,
          title: "",
          isActive: false,
          lectures: visibleLectures,
        },
      ];
    }
    const groups = new Map<string, CohortGroup>();
    for (const l of visibleLectures) {
      const cohort = cohorts.find((c) => c.id === l.cohort_id);
      const key = l.cohort_id || "__unassigned__";
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          title: cohort?.name || l.cohort?.name || "ללא מחזור",
          isActive: !!cohort?.is_active,
          lectures: [],
        });
      }
      groups.get(key)!.lectures.push(l);
    }
    return Array.from(groups.values()).sort((a, b) => {
      if (a.isActive && !b.isActive) return -1;
      if (!a.isActive && b.isActive) return 1;
      return a.title.localeCompare(b.title, "he");
    });
  })();
  const showGroupHeaders = !filterCohortId && groupedLectures.length > 0;

  async function handleDelete(id: string, title: string) {
    if (!confirm(`למחוק את "${title}"?`)) return;
    const { error: delErr } = await supabase.from("lectures").delete().eq("id", id);
    if (delErr) toast.error("שגיאה במחיקת ההרצאה");
    else toast.success("ההרצאה נמחקה");
    loadLectures();
  }

  function startEdit(lecture: Lecture) {
    setEditingId(lecture.id);
    setEditForm({
      lecture_number: lecture.lecture_number,
      title: lecture.title,
      description: lecture.description,
      scheduled_date: lecture.scheduled_date,
      start_time: lecture.start_time?.slice(0, 5) || "",
      end_time: lecture.end_time?.slice(0, 5) || "",
      location: lecture.location,
      lecturer: lecture.lecturer,
      recording_url: lecture.recording_url || "",
      presentation_url: lecture.presentation_url || "",
      cohort_id: lecture.cohort_id,
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm({});
    setError("");
  }

  async function saveEdit(id: string) {
    setLoading(true);
    setError("");

    const { error: err } = await supabase
      .from("lectures")
      .update({
        lecture_number: editForm.lecture_number || null,
        title: editForm.title,
        description: editForm.description || null,
        scheduled_date: editForm.scheduled_date,
        start_time: editForm.start_time || null,
        end_time: editForm.end_time || null,
        location: editForm.location || "zoom",
        lecturer: editForm.lecturer || null,
        recording_url: editForm.recording_url || null,
        presentation_url: editForm.presentation_url || null,
        cohort_id: editForm.cohort_id,
      })
      .eq("id", id);

    if (err) {
      setError("שגיאה בעדכון");
      setLoading(false);
      return;
    }

    setEditingId(null);
    setEditForm({});
    setLoading(false);
    toast.success("ההרצאה עודכנה");
    loadLectures();

    // Notify candidates + visitors about the lecture update
    await fetch("/api/notifications/broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roles: ["candidate", "visitor"],
        type: "lecture",
        title: "הרצאה עודכנה",
        body: editForm.title,
        link: "/",
      }),
    });

    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "lecture", description: `הרצאה עודכנה: ${editForm.title}` }) });

    // If recording or presentation was added, send additional notification
    if (editForm.recording_url || editForm.presentation_url) {
      await fetch("/api/notifications/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roles: ["candidate", "visitor"],
          type: "lecture",
          title: "תוכן חדש זמין",
          body: `הקלטה או מצגת נוספו להרצאה: ${editForm.title}`,
          link: "/",
        }),
      });
    }
  }

  async function handleCreate() {
    if (!newForm.title || !newForm.scheduled_date) {
      setError("שם ותאריך הם שדות חובה");
      return;
    }
    if (!newForm.cohort_id) {
      setError("יש לבחור מחזור");
      return;
    }
    setLoading(true);
    setError("");

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error: err } = await supabase.from("lectures").insert({
      lecture_number: newForm.lecture_number || null,
      title: newForm.title,
      description: newForm.description || null,
      scheduled_date: newForm.scheduled_date,
      start_time: newForm.start_time || null,
      end_time: newForm.end_time || null,
      location: newForm.location || "זום",
      lecturer: newForm.lecturer || null,
      recording_url: newForm.recording_url || null,
      presentation_url: newForm.presentation_url || null,
      cohort_id: newForm.cohort_id,
      created_by: user.id,
    });

    if (err) {
      setError("שגיאה ביצירת הרצאה");
      setLoading(false);
      return;
    }

    const activeCohortId = cohorts.find((c) => c.is_active)?.id;
    setNewForm({ location: "זום", cohort_id: activeCohortId });
    setShowNew(false);
    setLoading(false);
    toast.success("ההרצאה נוצרה");
    loadLectures();

    // Notify candidates + visitors about the new lecture
    await fetch("/api/notifications/broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roles: ["candidate", "visitor"],
        type: "lecture",
        title: "הרצאה חדשה נוספה",
        body: newForm.title,
        link: "/",
      }),
    });

    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "lecture", description: `הרצאה חדשה: ${newForm.title}` }) });
  }

  return (
    <>
      <PageHeader
        title="ניהול הרצאות"
        actions={
          !showNew && (
            <Button onClick={() => setShowNew(true)}>
              <Plus />
              הרצאה חדשה
            </Button>
          )
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="lectures-cohort-filter" className="text-sm text-muted-foreground">
            מחזור:
          </label>
          <select
            id="lectures-cohort-filter"
            value={filterCohortId}
            onChange={(e) => setFilterCohortId(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="">כל המחזורים</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.is_active ? " · פעיל" : ""}
              </option>
            ))}
          </select>
          {!initialLoading && (
            <span className="tabular ms-auto text-sm text-muted-foreground">
              {visibleLectures.length} הרצאות
            </span>
          )}
        </div>
      </PageHeader>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {showNew && (
        <div className="mb-10 rounded-2xl bg-well p-5 md:p-6">
          <h2 className="mb-5 text-lg font-semibold text-foreground">הרצאה חדשה</h2>
          <LectureFields
            idPrefix="new-lecture"
            form={newForm}
            onChange={setNewForm}
            cohorts={cohorts}
            required
            locationFallback="זום"
          />
          <div className="mt-6 flex items-center justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setShowNew(false);
                setNewForm({ location: "זום" });
                setError("");
              }}
            >
              ביטול
            </Button>
            <Button onClick={handleCreate} loading={loading}>
              צור הרצאה
            </Button>
          </div>
        </div>
      )}

      {initialLoading ? (
        <RowsSkeleton rows={7} />
      ) : lectures.length === 0 ? (
        <EmptyState
          icon={Mic2}
          title="עדיין אין הרצאות"
          description="הוסיפו את ההרצאה הראשונה כדי שתופיע ליזמים בלוח התוכנית."
          action={
            !showNew && (
              <Button onClick={() => setShowNew(true)}>
                <Plus />
                הרצאה חדשה
              </Button>
            )
          }
        />
      ) : visibleLectures.length === 0 ? (
        <EmptyState
          title="אין הרצאות במחזור שנבחר"
          description="בחרו מחזור אחר או הוסיפו הרצאה חדשה למחזור הזה."
        />
      ) : (
        <div>
        {groupedLectures.map((group) => (
          <Section
            key={group.key}
            title={
              showGroupHeaders ? (
                <span className="flex flex-wrap items-center gap-2">
                  {group.title}
                  {group.isActive && <Badge variant="success">פעיל</Badge>}
                  <span className="tabular text-sm font-normal text-muted-foreground">
                    {group.lectures.length} הרצאות
                  </span>
                </span>
              ) : undefined
            }
          >
            <Rows>
              {group.lectures.map((l) =>
                editingId === l.id ? (
                  <div key={l.id} className="py-4">
                    <div className="rounded-2xl bg-well p-5 md:p-6">
                      <LectureFields
                        idPrefix={`edit-lecture-${l.id}`}
                        form={editForm}
                        onChange={setEditForm}
                        cohorts={cohorts}
                        locationFallback="zoom"
                      />
                      <div className="mt-6">
                        <p className="mb-2 text-sm font-medium text-foreground">
                          חומרים נוספים (קבצים וקישורים)
                        </p>
                        <LectureResourcesSection lectureId={l.id} editable />
                      </div>
                      <div className="mt-6 flex items-center justify-end gap-2">
                        <Button variant="ghost" onClick={cancelEdit}>
                          ביטול
                        </Button>
                        <Button onClick={() => saveEdit(l.id)} loading={loading}>
                          שמירת שינויים
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div key={l.id} className="flex items-start gap-4 py-3.5">
                    <span className="tabular w-8 shrink-0 pt-0.5 text-center font-display text-xl leading-none font-bold text-foreground">
                      {l.lecture_number || "#"}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                        {l.title}
                        {l.cohort?.name && (
                          <Badge variant="secondary">{l.cohort.name}</Badge>
                        )}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                        <span className="tabular">{formatDate(l.scheduled_date)}</span>
                        {l.start_time && l.end_time && (
                          <span className="tabular" dir="ltr">
                            {l.start_time.slice(0, 5)} - {l.end_time.slice(0, 5)}
                          </span>
                        )}
                        {l.lecturer && <span>{l.lecturer}</span>}
                        {l.location && (
                          <span className="inline-flex items-center gap-1">
                            {l.location === "זום" ? (
                              <VideoIcon className="size-3.5" />
                            ) : (
                              <MapPin className="size-3.5" />
                            )}
                            {l.location}
                          </span>
                        )}
                      </div>
                      {l.description && (
                        <p className="mt-1 line-clamp-2 max-w-prose text-sm whitespace-pre-line text-muted-foreground">
                          {l.description}
                        </p>
                      )}
                      {(l.recording_url || l.presentation_url) && (
                        <div className="mt-2 flex flex-wrap items-center gap-4">
                          {l.recording_url && (
                            <a
                              href={l.recording_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sm text-brand-ink hover:underline"
                            >
                              <VideoIcon className="size-3.5" />
                              הקלטה
                              <ExternalLink className="size-3" />
                            </a>
                          )}
                          {l.presentation_url && (
                            <a
                              href={l.presentation_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-sm text-brand-ink hover:underline"
                            >
                              <FileText className="size-3.5" />
                              מצגת
                              <ExternalLink className="size-3" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => startEdit(l)}
                        title="עריכה"
                        aria-label={`עריכת ${l.title}`}
                        className="text-muted-foreground"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDelete(l.id, l.title)}
                        title="מחיקה"
                        aria-label={`מחיקת ${l.title}`}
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
