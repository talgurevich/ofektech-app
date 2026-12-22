"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import type { Cohort, Profile, Venture } from "@/lib/types";
import { ALL_COHORTS } from "@/lib/cohort-filter";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PageHeader, Section, Rows, EmptyState } from "@/components/ui/page";
import { ListSkeleton } from "@/components/skeletons";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { X, Users, UserPlus, AlertCircle, Briefcase } from "lucide-react";

const selectClass =
  "h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40";

interface AssignmentWithJoins {
  id: string;
  mentor_id: string;
  venture_id: string;
  assigned_at: string;
  venture: { id: string; name: string; description: string | null } | null;
  mentor: { id: string; full_name: string; email: string } | null;
}

export default function AdminAssignmentsPage() {
  const supabase = createClient();
  const [mentors, setMentors] = useState<Profile[]>([]);
  const [ventures, setVentures] = useState<(Venture & { memberCount: number })[]>([]);
  const [assignments, setAssignments] = useState<AssignmentWithJoins[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  // "" until cohorts load, then the active cohort id (or ALL_COHORTS).
  const [filterCohortId, setFilterCohortId] = useState("");
  const [selectedMentor, setSelectedMentor] = useState("");
  const [selectedVenture, setSelectedVenture] = useState("");
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    loadData().finally(() => setInitialLoading(false));
  }, []);

  async function loadData() {
    const [
      { data: mentorData },
      { data: ventureData },
      { data: assignmentData },
      { data: cohortData },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .eq("role", "mentor")
        .order("full_name"),
      supabase
        .from("ventures")
        .select("*")
        .order("name"),
      supabase
        .from("mentor_assignments")
        .select(
          "*, venture:ventures(id, name, description), mentor:profiles!mentor_assignments_mentor_id_fkey(id, full_name, email)"
        )
        .order("assigned_at", { ascending: false }),
      supabase.from("cohorts").select("*").order("created_at"),
    ]);

    if (mentorData) setMentors(mentorData);
    if (assignmentData) setAssignments(assignmentData as AssignmentWithJoins[]);
    if (cohortData) {
      setCohorts(cohortData);
      setFilterCohortId(
        (prev) => prev || cohortData.find((c) => c.is_active)?.id || ALL_COHORTS
      );
    }

    if (ventureData) {
      // Get member counts
      const withCounts = await Promise.all(
        ventureData.map(async (v) => {
          const { count } = await supabase
            .from("profiles")
            .select("*", { count: "exact", head: true })
            .eq("venture_id", v.id);
          return { ...v, memberCount: count || 0 };
        })
      );
      setVentures(withCounts);
    }
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMentor || !selectedVenture) return;

    setLoading(true);

    const { error } = await supabase.from("mentor_assignments").insert({
      mentor_id: selectedMentor,
      venture_id: selectedVenture,
    });

    if (error) {
      if (error.code === "23505") {
        toast.error("שיבוץ זה כבר קיים");
      } else {
        toast.error(`שגיאה: ${error.message}`);
      }
    } else {
      toast.success("השיבוץ נוסף בהצלחה");

      // Notify the mentor about the new venture assignment
      const venture = ventures.find((v) => v.id === selectedVenture);
      await fetch("/api/notifications/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: selectedMentor,
          type: "task",
          title: "מיזם חדש שובץ אליך",
          body: venture?.name || "",
          link: "/",
        }),
      });

      fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "assignment", description: `מנטור שובץ למיזם` }) });

      setSelectedVenture("");
    }

    setLoading(false);
    loadData();
  }

  async function handleRemove(id: string) {
    if (!confirm("להסיר שיבוץ זה?")) return;

    const { error } = await supabase
      .from("mentor_assignments")
      .delete()
      .eq("id", id);

    if (error) {
      toast.error(`שגיאה: ${error.message}`);
    } else {
      toast.success("השיבוץ הוסר");
    }

    loadData();
  }

  // Scope ventures (and therefore assignments) to the selected cohort. Mentors
  // aren't cohort-bound — the same people often return — so they all stay.
  const visibleVentures =
    filterCohortId === ALL_COHORTS
      ? ventures
      : ventures.filter((v) => v.cohort_id === filterCohortId);
  const visibleVentureIds = new Set(visibleVentures.map((v) => v.id));
  const visibleAssignments = assignments.filter((a) =>
    visibleVentureIds.has(a.venture_id)
  );

  // Group assignments by mentor
  const assignmentsByMentor = new Map<
    string,
    { mentor: Profile; assignments: AssignmentWithJoins[] }
  >();
  mentors.forEach((m) => {
    assignmentsByMentor.set(m.id, { mentor: m, assignments: [] });
  });
  visibleAssignments.forEach((a) => {
    const group = assignmentsByMentor.get(a.mentor_id);
    if (group) {
      group.assignments.push(a);
    }
  });

  // Find unassigned ventures
  const assignedVentureIds = new Set(visibleAssignments.map((a) => a.venture_id));
  const unassignedVentures = visibleVentures.filter(
    (v) => !assignedVentureIds.has(v.id)
  );

  if (initialLoading) {
    return <ListSkeleton bare action={false} filters rows={7} />;
  }

  return (
    <>
      <PageHeader
        title="שיבוץ מנטורים"
        description="שיבוץ מיזמים למנטורים. כל מנטור יכול לראות רק את המיזמים המשובצים אליו."
      >
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          מחזור:
          <select
            value={filterCohortId}
            onChange={(e) => {
              setFilterCohortId(e.target.value);
              setSelectedVenture("");
            }}
            className={selectClass}
          >
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.is_active ? " · פעיל" : ""}
              </option>
            ))}
            <option value={ALL_COHORTS}>כל המחזורים</option>
          </select>
        </label>
      </PageHeader>

      {/* Assign form */}
      <Section title="שיבוץ חדש">
        <form
          onSubmit={handleAssign}
          className="flex flex-wrap items-end gap-3 rounded-2xl bg-well p-4"
        >
          <div className="min-w-[180px] flex-1 space-y-1.5">
            <Label htmlFor="assign-mentor">מנטור/ית</Label>
            <select
              id="assign-mentor"
              value={selectedMentor}
              onChange={(e) => setSelectedMentor(e.target.value)}
              required
              className={cn(selectClass, "w-full")}
            >
              <option value="">בחר מנטור/ית</option>
              {mentors.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name || m.email}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[180px] flex-1 space-y-1.5">
            <Label htmlFor="assign-venture">מיזם</Label>
            <select
              id="assign-venture"
              value={selectedVenture}
              onChange={(e) => setSelectedVenture(e.target.value)}
              required
              className={cn(selectClass, "w-full")}
            >
              <option value="">בחר מיזם</option>
              {visibleVentures.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.memberCount} חברים)
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" loading={loading}>
            <UserPlus />
            שבץ
          </Button>
        </form>
      </Section>

      {/* Mentors with assignments */}
      <Section title="מנטורים ושיבוצים">
        {mentors.length === 0 ? (
          <EmptyState
            icon={Users}
            title="אין מנטורים במערכת"
            description="הוסיפו מנטורים במסך ניהול המשתמשים ואז שבצו אליהם מיזמים."
          />
        ) : (
          <Rows>
            {Array.from(assignmentsByMentor.values()).map(
              ({ mentor, assignments: mentorAssignments }) => (
                <div
                  key={mentor.id}
                  className="grid gap-x-6 gap-y-2 py-3.5 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] md:items-center"
                >
                  <div className="min-w-0">
                    <p className="flex items-baseline gap-2">
                      <span className="truncate font-semibold text-foreground">
                        {mentor.full_name || mentor.email}
                      </span>
                      <span className="tabular shrink-0 text-xs text-muted-foreground">
                        {mentorAssignments.length} מיזמים
                      </span>
                    </p>
                    <p
                      className="truncate text-start text-xs text-muted-foreground"
                      dir="ltr"
                    >
                      {mentor.email}
                    </p>
                  </div>

                  {mentorAssignments.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {mentorAssignments.map((a) => {
                        const ventureInfo = ventures.find((v) => v.id === a.venture_id);
                        return (
                          <span
                            key={a.id}
                            className="inline-flex h-7 items-center gap-1.5 rounded-full bg-well ps-3 pe-1 text-sm text-foreground"
                          >
                            <Briefcase className="size-3 text-brand-ink" />
                            {a.venture?.name || "---"}
                            {ventureInfo && (
                              <span className="tabular text-xs text-muted-foreground">
                                ({ventureInfo.memberCount})
                              </span>
                            )}
                            <button
                              onClick={() => handleRemove(a.id)}
                              className="cursor-pointer rounded-full p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                              aria-label={`הסרת השיבוץ של ${a.venture?.name || "המיזם"}`}
                              title="הסרת שיבוץ"
                            >
                              <X className="size-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">אין מיזמים משובצים</p>
                  )}
                </div>
              )
            )}
          </Rows>
        )}
      </Section>

      {/* Unassigned ventures */}
      {unassignedVentures.length > 0 && (
        <Section
          title={
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="size-5 text-warning-ink" />
              מיזמים ללא מנטור
              <span className="tabular text-sm font-normal text-muted-foreground">
                {unassignedVentures.length}
              </span>
            </span>
          }
        >
          <div className="grid border-t border-line sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3">
            {unassignedVentures.map((v) => (
              <div
                key={v.id}
                className="flex min-w-0 items-baseline justify-between gap-3 border-b border-line py-2.5"
              >
                <p className="truncate text-sm font-medium text-foreground">{v.name}</p>
                <p className="tabular shrink-0 text-xs text-muted-foreground">
                  {v.memberCount} חברים
                </p>
              </div>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
