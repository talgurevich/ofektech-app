"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Profile, Venture, Cohort, AdminNoteSeverity } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader, Section, Rows, EmptyState } from "@/components/ui/page";
import { ListSkeleton } from "@/components/skeletons";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Briefcase,
  Plus,
  Trash2,
  X,
  UserPlus,
  AlertCircle,
  Pencil,
  Check,
  StickyNote,
} from "lucide-react";

const selectClass =
  "h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40";

type NoteSummary = { count: number; topSeverity: AdminNoteSeverity };

const SEVERITY_RANK: Record<AdminNoteSeverity, number> = {
  info: 0,
  watch: 1,
  blocker: 2,
};

const NOTE_BADGE_VARIANT: Record<
  AdminNoteSeverity,
  "secondary" | "warning" | "destructive"
> = {
  info: "secondary",
  watch: "warning",
  blocker: "destructive",
};

const NOTE_LABEL: Record<AdminNoteSeverity, string> = {
  info: "מידע",
  watch: "מעקב",
  blocker: "חוסם",
};

export default function AdminVenturesPage() {
  const supabase = createClient();
  const [ventures, setVentures] = useState<
    (Venture & { members: Profile[]; cohort: Cohort | null })[]
  >([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [candidates, setCandidates] = useState<Profile[]>([]);
  const [noteSummaries, setNoteSummaries] = useState<Map<string, NoteSummary>>(
    new Map()
  );
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [cohortId, setCohortId] = useState("");

  // Assign candidate state per venture
  const [assignTarget, setAssignTarget] = useState<string | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState("");

  // Edit venture state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");

  useEffect(() => {
    loadData().finally(() => setInitialLoading(false));
  }, []);

  async function loadData() {
    const [
      { data: ventureData },
      { data: cohortData },
      { data: candidateData },
      { data: openNotes },
    ] = await Promise.all([
      supabase
        .from("ventures")
        .select("*, cohort:cohorts(*)")
        .order("created_at", { ascending: false }),
      supabase.from("cohorts").select("*").order("created_at"),
      supabase
        .from("profiles")
        .select("*")
        .eq("role", "candidate")
        .order("full_name"),
      supabase
        .from("admin_venture_notes")
        .select("venture_id, severity")
        .is("resolved_at", null),
    ]);

    if (cohortData) setCohorts(cohortData);
    if (candidateData) setCandidates(candidateData);

    const summaries = new Map<string, NoteSummary>();
    (openNotes || []).forEach((n) => {
      const vId = n.venture_id as string;
      const sev = n.severity as AdminNoteSeverity;
      const cur = summaries.get(vId);
      if (!cur) {
        summaries.set(vId, { count: 1, topSeverity: sev });
      } else {
        cur.count += 1;
        if (SEVERITY_RANK[sev] > SEVERITY_RANK[cur.topSeverity]) {
          cur.topSeverity = sev;
        }
      }
    });
    setNoteSummaries(summaries);

    if (ventureData) {
      // Get members for each venture
      const withMembers = await Promise.all(
        ventureData.map(async (v) => {
          const { data: members } = await supabase
            .from("profiles")
            .select("*")
            .eq("venture_id", v.id)
            .order("full_name");
          return {
            ...v,
            members: (members || []) as Profile[],
            cohort: v.cohort as Cohort | null,
          };
        })
      );
      setVentures(withMembers);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);

    const { error } = await supabase.from("ventures").insert({
      name: name.trim(),
      description: description.trim() || null,
      cohort_id: cohortId || null,
    });

    if (error) {
      toast.error(`שגיאה: ${error.message}`);
    } else {
      toast.success("המיזם נוצר בהצלחה");
      fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "venture", description: `מיזם חדש: ${name.trim()}` }) });
      setName("");
      setDescription("");
      setCohortId("");
    }

    setLoading(false);
    loadData();
  }

  async function handleAssignCandidate(ventureId: string) {
    if (!selectedCandidate) return;
    setLoading(true);

    const { error } = await supabase
      .from("profiles")
      .update({ venture_id: ventureId })
      .eq("id", selectedCandidate);

    if (error) {
      toast.error(`שגיאה: ${error.message}`);
    } else {
      toast.success("החניך/ה שובץ/ה למיזם");
      setSelectedCandidate("");
      setAssignTarget(null);
    }

    setLoading(false);
    loadData();
  }

  async function handleRemoveCandidate(candidateId: string) {
    if (!confirm("להסיר חניך/ה מהמיזם?")) return;

    const { error } = await supabase
      .from("profiles")
      .update({ venture_id: null })
      .eq("id", candidateId);

    if (error) {
      toast.error(`שגיאה: ${error.message}`);
    } else {
      toast.success("החניך/ה הוסר/ה מהמיזם");
    }

    loadData();
  }

  async function handleDeleteVenture(ventureId: string) {
    if (!confirm("למחוק מיזם זה? פעולה זו לא ניתנת לביטול.")) return;

    // First remove all candidates from this venture
    await supabase
      .from("profiles")
      .update({ venture_id: null })
      .eq("venture_id", ventureId);

    // Delete mentor assignments for this venture
    await supabase
      .from("mentor_assignments")
      .delete()
      .eq("venture_id", ventureId);

    // Delete venture chapter entries
    await supabase
      .from("venture_chapter_entries")
      .delete()
      .eq("venture_id", ventureId);

    // Workbook entries cascade via ON DELETE CASCADE on venture_id, but be explicit
    await supabase.from("workbook_entries").delete().eq("venture_id", ventureId);

    // Delete sessions and their feedback
    const { data: sessions } = await supabase
      .from("mentor_sessions")
      .select("id")
      .eq("venture_id", ventureId);
    if (sessions && sessions.length > 0) {
      const sessionIds = sessions.map((s) => s.id);
      await supabase
        .from("session_feedback")
        .delete()
        .in("session_id", sessionIds);
    }
    await supabase
      .from("mentor_sessions")
      .delete()
      .eq("venture_id", ventureId);

    const { error } = await supabase
      .from("ventures")
      .delete()
      .eq("id", ventureId);

    if (error) {
      toast.error(`שגיאה: ${error.message}`);
    } else {
      toast.success("המיזם נמחק");
    }

    loadData();
  }

  function startEdit(venture: Venture & { members: Profile[]; cohort: Cohort | null }) {
    setEditingId(venture.id);
    setEditName(venture.name);
    setEditDescription(venture.description || "");
  }

  async function saveEdit(ventureId: string) {
    if (!editName.trim()) return;
    setLoading(true);

    const { error } = await supabase
      .from("ventures")
      .update({
        name: editName.trim(),
        description: editDescription.trim() || null,
      })
      .eq("id", ventureId);

    if (error) {
      toast.error(`שגיאה: ${error.message}`);
    } else {
      setEditingId(null);
    }

    setLoading(false);
    loadData();
  }

  // Candidates not assigned to any venture
  const unassignedCandidates = candidates.filter((c) => !c.venture_id);

  if (initialLoading) {
    return <ListSkeleton bare action={false} filters rows={7} />;
  }

  return (
    <>
      <PageHeader
        title="ניהול מיזמים"
        description="יצירה וניהול של מיזמים, שיבוץ חניכים למיזמים"
      />

      {/* Create venture form */}
      <Section title="מיזם חדש">
        <form
          onSubmit={handleCreate}
          className="flex flex-wrap items-end gap-3 rounded-2xl bg-well p-4"
        >
          <div className="min-w-[200px] flex-1 space-y-1.5">
            <Label htmlFor="venture-name">שם המיזם</Label>
            <Input
              id="venture-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="שם המיזם"
            />
          </div>
          <div className="min-w-[200px] flex-1 space-y-1.5">
            <Label htmlFor="venture-description">תיאור</Label>
            <Input
              id="venture-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="תיאור קצר (אופציונלי)"
            />
          </div>
          <div className="min-w-[150px] space-y-1.5">
            <Label htmlFor="venture-cohort">מחזור</Label>
            <select
              id="venture-cohort"
              value={cohortId}
              onChange={(e) => setCohortId(e.target.value)}
              className={cn(selectClass, "w-full")}
            >
              <option value="">ללא מחזור</option>
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" loading={loading}>
            <Plus />
            צור מיזם
          </Button>
        </form>
      </Section>

      {/* Venture list */}
      <Section
        title={
          <span className="inline-flex items-baseline gap-2">
            מיזמים
            <span className="tabular text-sm font-normal text-muted-foreground">
              {ventures.length}
            </span>
          </span>
        }
      >
        {ventures.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="אין מיזמים עדיין"
            description="צרו את המיזם הראשון בטופס שלמעלה ואז שבצו אליו חניכים."
          />
        ) : (
          <Rows>
            {ventures.map((venture) => {
              const summary = noteSummaries.get(venture.id);
              return (
                <div key={venture.id} className="py-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    {editingId === venture.id ? (
                      <div className="flex flex-1 flex-wrap items-center gap-2">
                        <Input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          aria-label="שם המיזם"
                          className="min-w-[150px] flex-1"
                        />
                        <Input
                          type="text"
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="תיאור"
                          aria-label="תיאור"
                          className="min-w-[150px] flex-1"
                        />
                        <Button
                          size="icon"
                          onClick={() => saveEdit(venture.id)}
                          disabled={loading}
                          aria-label="שמירת שינויים"
                          title="שמירת שינויים"
                        >
                          <Check />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEditingId(null)}
                          aria-label="ביטול"
                          title="ביטול"
                        >
                          <X />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/admin/ventures/${venture.id}`}
                            className="font-semibold text-foreground transition-colors hover:text-brand-ink"
                          >
                            {venture.name}
                          </Link>
                          {venture.description && (
                            <p className="text-xs text-muted-foreground">
                              {venture.description}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {summary && (
                            <Link
                              href={`/admin/ventures/${venture.id}#admin-notes`}
                              title={`${summary.count} הערות אדמין פתוחות`}
                              className="transition-opacity hover:opacity-80"
                            >
                              <Badge variant={NOTE_BADGE_VARIANT[summary.topSeverity]}>
                                <StickyNote />
                                {summary.count} · {NOTE_LABEL[summary.topSeverity]}
                              </Badge>
                            </Link>
                          )}
                          {venture.cohort && (
                            <Badge variant="success">{venture.cohort.name}</Badge>
                          )}
                          <span className="tabular text-xs text-muted-foreground">
                            {venture.members.length} חברים
                          </span>
                          <div className="flex items-center">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-muted-foreground"
                              onClick={() => startEdit(venture)}
                              aria-label="עריכת מיזם"
                              title="עריכת מיזם"
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => handleDeleteVenture(venture.id)}
                              aria-label="מחיקת מיזם"
                              title="מחיקת מיזם"
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Members + assign */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {venture.members.map((member) => (
                      <span
                        key={member.id}
                        className="inline-flex h-7 items-center gap-1 rounded-full bg-well ps-3 pe-1 text-sm text-foreground"
                      >
                        {member.full_name || member.email}
                        <button
                          onClick={() => handleRemoveCandidate(member.id)}
                          className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`הסרת ${member.full_name || member.email} מהמיזם`}
                          title="הסרה מהמיזם"
                        >
                          <X className="size-3" />
                        </button>
                      </span>
                    ))}
                    {venture.members.length === 0 && (
                      <span className="text-sm text-muted-foreground">אין חברים עדיין</span>
                    )}

                    {assignTarget === venture.id ? (
                      <div className="flex w-full items-center gap-2 sm:w-auto">
                        <select
                          value={selectedCandidate}
                          onChange={(e) => setSelectedCandidate(e.target.value)}
                          aria-label="חניך/ה לשיבוץ"
                          className={cn(selectClass, "h-8 min-w-0 flex-1 sm:w-56 sm:flex-none")}
                        >
                          <option value="">בחר חניך/ה</option>
                          {unassignedCandidates.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.full_name || c.email}
                            </option>
                          ))}
                        </select>
                        <Button
                          size="sm"
                          onClick={() => handleAssignCandidate(venture.id)}
                          disabled={!selectedCandidate || loading}
                        >
                          שבץ
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => {
                            setAssignTarget(null);
                            setSelectedCandidate("");
                          }}
                          aria-label="ביטול"
                        >
                          <X />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => setAssignTarget(venture.id)}
                      >
                        <UserPlus />
                        הוסף חניך/ה
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </Rows>
        )}
      </Section>

      {/* Unassigned candidates */}
      {unassignedCandidates.length > 0 && (
        <Section
          title={
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="size-5 text-warning-ink" />
              חניכים ללא מיזם
              <span className="tabular text-sm font-normal text-muted-foreground">
                {unassignedCandidates.length}
              </span>
            </span>
          }
        >
          <div className="grid border-t border-line sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3">
            {unassignedCandidates.map((c) => (
              <div key={c.id} className="min-w-0 border-b border-line py-2.5">
                <p className="truncate text-sm font-medium text-foreground">
                  {c.full_name || "---"}
                </p>
                <p className="truncate text-start text-xs text-muted-foreground" dir="ltr">
                  {c.email}
                </p>
              </div>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
