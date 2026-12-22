"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import type { Profile, UserRole, Cohort } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, Section, Rows, Row, EmptyState } from "@/components/ui/page";
import { ListSkeleton } from "@/components/skeletons";
import { Users, Plus, Trash2, X, Check, Upload, Send } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ProfileAvatar } from "@/components/profile-avatar";

const selectClass =
  "h-10 rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-colors hover:border-ink/30 focus-visible:border-brand-strong focus-visible:ring-3 focus-visible:ring-ring/40";

export default function AdminUsersPage() {
  const supabase = createClient();
  const [profiles, setProfiles] = useState<(Profile & { cohort?: { name: string } | null })[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<UserRole>("candidate");
  const [cohortId, setCohortId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [newCohortName, setNewCohortName] = useState("");
  const [showNewCohort, setShowNewCohort] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkCohortId, setBulkCohortId] = useState<string>("");
  const [bulkResults, setBulkResults] = useState<{ name: string; email: string; ok: boolean; error?: string }[]>([]);

  useEffect(() => {
    Promise.all([loadProfiles(), loadCohorts()]).finally(() =>
      setInitialLoading(false)
    );
  }, []);

  async function loadProfiles() {
    const { data } = await supabase
      .from("profiles")
      .select("*, cohort:cohorts(name)")
      .order("created_at", { ascending: false });
    if (data) setProfiles(data);
  }

  async function loadCohorts() {
    const { data } = await supabase
      .from("cohorts")
      .select("*")
      .order("created_at", { ascending: true });
    if (data) {
      setCohorts(data);
      if (data.length > 0 && !cohortId) {
        const active = data.find((c) => c.is_active);
        if (active) setCohortId(active.id);
      }
    }
  }

  async function handleCreateCohort() {
    if (!newCohortName.trim()) return;
    setLoading(true);
    await supabase.from("cohorts").insert({ name: newCohortName.trim() });
    setNewCohortName("");
    setShowNewCohort(false);
    setLoading(false);
    loadCohorts();
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const body: Record<string, string> = { email, full_name: fullName, role };
    if (role === "candidate" && cohortId) {
      body.cohort_id = cohortId;
    }

    const res = await fetch("/api/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (!res.ok) {
      toast.error(`שגיאה: ${data.error}`);
    } else {
      toast.success(`${fullName || email} נוסף/ה בהצלחה`);
      setEmail("");
      setFullName("");
      loadProfiles();
    }

    setLoading(false);
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`למחוק את ${name || "המשתמש"}?`)) return;

    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    const data = await res.json();

    if (!res.ok) {
      toast.error(`שגיאה: ${data.error}`);
    } else {
      toast.success("המשתמש נמחק");
      loadProfiles();
    }
  }

  async function handleResendInvite(email: string, fullName: string, userRole: string) {
    const res = await fetch("/api/resend-invite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, full_name: fullName, role: userRole }),
    });
    const data = await res.json();

    if (!res.ok) {
      toast.error(`שגיאה: ${data.error}`);
    } else {
      toast.success(`הזמנה נשלחה שוב ל-${email}`);
    }
  }

  function parseBulkLines() {
    return bulkText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => {
        // Support: name, role, email  OR  name, email (defaults to candidate)
        const parts = line.split(/[,\t]/).map((p) => p.trim());
        if (parts.length >= 3) {
          return { full_name: parts[0], role: parts[1], email: parts[2] };
        } else if (parts.length === 2) {
          // Check if second part is email
          if (parts[1].includes("@")) {
            return { full_name: parts[0], role: "candidate", email: parts[1] };
          }
          return { full_name: parts[0], role: parts[1], email: "" };
        }
        return { full_name: "", role: "candidate", email: parts[0] };
      });
  }

  async function handleBulkInvite() {
    const lines = parseBulkLines();
    if (lines.length === 0) return;

    setLoading(true);
    setBulkResults([]);
    const results: typeof bulkResults = [];

    for (const line of lines) {
      if (!line.email || !line.email.includes("@")) {
        results.push({ name: line.full_name || line.email, email: line.email, ok: false, error: "אימייל לא תקין" });
        continue;
      }

      const body: Record<string, string> = {
        email: line.email,
        full_name: line.full_name,
        role: line.role,
      };
      if (line.role === "candidate" && bulkCohortId) {
        body.cohort_id = bulkCohortId;
      }

      const res = await fetch("/api/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      results.push({
        name: line.full_name || line.email,
        email: line.email,
        ok: res.ok,
        error: res.ok ? undefined : data.error,
      });
    }

    setBulkResults(results);
    setLoading(false);
    loadProfiles();
  }

  async function handleCohortChange(userId: string, newCohortId: string) {
    await supabase
      .from("profiles")
      .update({ cohort_id: newCohortId || null })
      .eq("id", userId);
    loadProfiles();
  }

  const roleLabels: Record<UserRole, string> = {
    admin: "מנהל",
    candidate: "יזם/ית",
    mentor: "מנטור/ית",
    visitor: "מאזין/ת",
  };

  const candidates = profiles.filter((p) => p.role === "candidate");
  const mentors = profiles.filter((p) => p.role === "mentor");
  const visitors = profiles.filter((p) => p.role === "visitor");
  const admins = profiles.filter((p) => p.role === "admin");

  // Group candidates by cohort
  const candidatesByCohort = new Map<string, typeof candidates>();
  candidates.forEach((c) => {
    const cohortName = c.cohort?.name || "ללא מחזור";
    if (!candidatesByCohort.has(cohortName)) candidatesByCohort.set(cohortName, []);
    candidatesByCohort.get(cohortName)!.push(c);
  });

  if (initialLoading) {
    return <ListSkeleton bare action={false} filters rows={8} />;
  }

  const bulkLines = bulkText.trim() ? parseBulkLines() : [];

  function personRow(
    p: (typeof profiles)[number],
    tone: "green" | "navy" | "gray",
    options: { link?: boolean; cohort?: boolean; actions?: boolean }
  ) {
    const identity = (
      <>
        <p className="truncate text-sm font-medium text-foreground">
          {p.full_name || "ללא שם"}
        </p>
        <p className="truncate text-start text-xs text-muted-foreground" dir="ltr">
          {p.email}
        </p>
      </>
    );
    return (
      <Row key={p.id} className="flex-wrap gap-x-3 gap-y-2 py-2.5">
        <ProfileAvatar
          fullName={p.full_name}
          email={p.email}
          avatarUrl={p.avatar_url}
          size={32}
          tone={tone}
        />
        <div className="min-w-0 flex-1">
          {options.link ? (
            <Link href={`/admin/candidates/${p.id}`} className="block hover:underline">
              {identity}
            </Link>
          ) : (
            identity
          )}
        </div>
        {(options.cohort || options.actions) && (
          <div className="flex shrink-0 items-center gap-1">
            {options.cohort && (
              <select
                value={p.cohort_id || ""}
                onChange={(e) => handleCohortChange(p.id, e.target.value)}
                aria-label="מחזור"
                className={cn(selectClass, "me-1 h-8 px-2 text-xs")}
              >
                <option value="">ללא מחזור</option>
                {cohorts.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            )}
            {options.actions && (
              <>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground hover:text-brand-ink"
                  onClick={() => handleResendInvite(p.email, p.full_name, p.role)}
                  title="שלח הזמנה מחדש"
                  aria-label="שלח הזמנה מחדש"
                >
                  <Send />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => handleDelete(p.id, p.full_name)}
                  title="מחיקת משתמש"
                  aria-label="מחיקת משתמש"
                >
                  <Trash2 />
                </Button>
              </>
            )}
          </div>
        )}
      </Row>
    );
  }

  return (
    <>
      <PageHeader title="ניהול משתמשים" />

      {/* Invite form */}
      <Section title="הוספת משתמש">
        <form
          onSubmit={handleInvite}
          className="flex flex-wrap items-center gap-2 rounded-2xl bg-well p-4"
        >
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="אימייל"
            aria-label="אימייל"
            required
            className="min-w-[200px] flex-1"
            dir="ltr"
          />
          <Input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="שם מלא"
            aria-label="שם מלא"
            className="min-w-[200px] flex-1"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            aria-label="תפקיד"
            className={selectClass}
          >
            <option value="candidate">יזם/ית</option>
            <option value="mentor">מנטור/ית</option>
            <option value="visitor">מאזין/ת</option>
            <option value="admin">מנהל/ת</option>
          </select>
          {role === "candidate" && cohorts.length > 0 && (
            <select
              value={cohortId}
              onChange={(e) => setCohortId(e.target.value)}
              aria-label="מחזור"
              className={selectClass}
            >
              <option value="">בחר מחזור</option>
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <Button type="submit" loading={loading}>
            הוסף משתמש
          </Button>
        </form>
      </Section>

      {/* Bulk invite */}
      <Section
        title="הוספה מרובה"
        description="הדבקת רשימה של שמות, תפקידים ואימיילים"
        action={
          !showBulk && (
            <Button variant="outline" size="sm" onClick={() => setShowBulk(true)}>
              <Upload />
              הוספת רשימה
            </Button>
          )
        }
      >
        {showBulk && (
          <div className="space-y-4 rounded-2xl bg-well p-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              הדביקו רשימה. כל שורה בפורמט: <span className="font-mono" dir="ltr">שם, תפקיד, אימייל</span>
              <br />
              תפקידים: candidate / mentor / visitor
              <br />
              אם לא מציינים תפקיד: <span className="font-mono" dir="ltr">שם, אימייל</span> (ברירת מחדל: candidate)
            </p>
            <Textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={6}
              className="bg-background font-mono"
              dir="ltr"
              placeholder={`דוד כהן, candidate, david@example.com\nשרה לוי, mentor, sarah@example.com\nמשה ישראלי, moshe@example.com`}
            />
            {cohorts.length > 0 && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                מחזור ליזמים:
                <select
                  value={bulkCohortId}
                  onChange={(e) => setBulkCohortId(e.target.value)}
                  className={cn(selectClass, "h-8 px-2 text-xs")}
                >
                  <option value="">ללא</option>
                  {cohorts.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>
            )}

            {/* Preview */}
            {bulkText.trim() && (
              <div>
                <p className="mb-2 text-xs text-muted-foreground">
                  תצוגה מקדימה ({bulkLines.length} משתמשים):
                </p>
                <div className="rows max-h-40 overflow-y-auto rounded-xl bg-background px-3">
                  {bulkLines.map((line, i) => (
                    <div key={i} className="flex items-center justify-between gap-3 py-1.5 text-xs">
                      <span className="font-medium text-foreground">{line.full_name || "ללא שם"}</span>
                      <div className="flex items-center gap-3">
                        <Badge variant="secondary">
                          {line.role === "mentor" ? "מנטור" : line.role === "visitor" ? "מאזין" : "יזם"}
                        </Badge>
                        <span className="text-muted-foreground" dir="ltr">{line.email || "חסר"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Results */}
            {bulkResults.length > 0 && (
              <div>
                <p className="mb-2 text-xs text-muted-foreground">תוצאות:</p>
                <div className="rows max-h-40 overflow-y-auto rounded-xl bg-background px-3">
                  {bulkResults.map((r, i) => (
                    <div
                      key={i}
                      className={cn(
                        "flex items-center justify-between gap-3 py-1.5 text-xs",
                        r.ok ? "text-brand-ink" : "text-destructive"
                      )}
                    >
                      <span>
                        {r.ok ? "✓" : "✗"} {r.name}
                      </span>
                      <span dir="ltr">{r.ok ? r.email : r.error}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => { setShowBulk(false); setBulkText(""); setBulkResults([]); }}
              >
                ביטול
              </Button>
              <Button
                onClick={handleBulkInvite}
                loading={loading}
                disabled={!bulkText.trim()}
              >
                {!loading && <Upload />}
                {`הוסף ${bulkLines.length} משתמשים`}
              </Button>
            </div>
          </div>
        )}
      </Section>

      {/* Cohort management */}
      <Section
        title="מחזורים"
        action={
          !showNewCohort && (
            <Button variant="outline" size="sm" onClick={() => setShowNewCohort(true)}>
              <Plus />
              מחזור חדש
            </Button>
          )
        }
      >
        <div className="flex flex-wrap gap-2">
          {cohorts.map((c) => (
            <Badge key={c.id} variant={c.is_active ? "success" : "secondary"}>
              {c.name}
              {c.is_active && " (פעיל)"}
            </Badge>
          ))}
          {cohorts.length === 0 && (
            <p className="text-sm text-muted-foreground">
              אין מחזורים עדיין. אפשר ליצור את הראשון מכאן.
            </p>
          )}
        </div>
        {showNewCohort && (
          <div className="mt-4 flex max-w-md items-center gap-2">
            <Input
              type="text"
              value={newCohortName}
              onChange={(e) => setNewCohortName(e.target.value)}
              placeholder="שם המחזור (למשל: מחזור א׳)"
              aria-label="שם המחזור"
              className="flex-1"
            />
            <Button
              size="icon"
              onClick={handleCreateCohort}
              disabled={loading}
              aria-label="יצירת מחזור"
            >
              <Check />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => { setShowNewCohort(false); setNewCohortName(""); }}
              aria-label="ביטול"
            >
              <X />
            </Button>
          </div>
        )}
      </Section>

      {/* Candidates by cohort */}
      <Section title={<CountTitle label="יזמים" count={candidates.length} />}>
        {Array.from(candidatesByCohort.entries()).map(([cohortName, members]) => (
          <div key={cohortName} className="mb-6 last:mb-0">
            <h3 className="mb-1.5 text-sm font-medium text-muted-foreground">
              {cohortName}
            </h3>
            <Rows>
              {members.map((p) =>
                personRow(p, "green", { link: true, cohort: true, actions: true })
              )}
            </Rows>
          </div>
        ))}
        {candidates.length === 0 && (
          <EmptyState
            icon={Users}
            title="אין יזמים עדיין"
            description="הוסיפו יזמים בטופס שלמעלה או בהוספה מרובה."
          />
        )}
      </Section>

      {/* Mentors */}
      <Section title={<CountTitle label="מנטורים" count={mentors.length} />}>
        {mentors.length === 0 ? (
          <EmptyState
            icon={Users}
            title="אין מנטורים עדיין"
            description="הוסיפו מנטור/ית בטופס שלמעלה."
          />
        ) : (
          <Rows>{mentors.map((p) => personRow(p, "navy", { actions: true }))}</Rows>
        )}
      </Section>

      {/* Visitors */}
      <Section title={<CountTitle label="מאזינים" count={visitors.length} />}>
        {visitors.length === 0 ? (
          <EmptyState
            icon={Users}
            title="אין מאזינים עדיין"
            description="הוסיפו מאזין/ת בטופס שלמעלה."
          />
        ) : (
          <Rows>{visitors.map((p) => personRow(p, "navy", { actions: true }))}</Rows>
        )}
      </Section>

      {/* Admins */}
      {admins.length > 0 && (
        <Section title={<CountTitle label="מנהלים" count={admins.length} />}>
          <Rows>{admins.map((p) => personRow(p, "gray", {}))}</Rows>
        </Section>
      )}
    </>
  );
}

function CountTitle({ label, count }: { label: string; count: number }) {
  return (
    <span className="inline-flex items-baseline gap-2">
      {label}
      <span className="tabular text-sm font-normal text-muted-foreground">{count}</span>
    </span>
  );
}
