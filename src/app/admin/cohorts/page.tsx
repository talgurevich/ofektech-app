import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader, Section, EmptyState } from "@/components/ui/page";
import {
  GraduationCap,
  Check,
  Plus,
  ClipboardCheck,
  Trophy,
} from "lucide-react";

// Per-cohort programme phase switches. Both default to off on a new cohort;
// the admin flips them when the cohort reaches that point of the programme.
const PHASE_FLAGS = ["ending_checkin_open", "demo_day_judging_open"] as const;
type PhaseFlag = (typeof PHASE_FLAGS)[number];

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") redirect("/");
  return supabase;
}

async function createCohortAction(formData: FormData) {
  "use server";
  const name = String(formData.get("name") || "").trim();
  if (!name) return;
  const supabase = await requireAdmin();
  await supabase.from("cohorts").insert({ name, is_active: false });
  revalidatePath("/admin/cohorts");
}

async function activateCohortAction(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  if (!id) return;
  const supabase = await requireAdmin();

  // Turn off the currently active cohort first so the partial unique index
  // doesn't reject the new one. Admin policy allows the update.
  await supabase
    .from("cohorts")
    .update({ is_active: false })
    .eq("is_active", true);
  await supabase
    .from("cohorts")
    .update({ is_active: true })
    .eq("id", id);
  revalidatePath("/admin/cohorts");
}

async function togglePhaseFlagAction(formData: FormData) {
  "use server";
  const id = String(formData.get("id") || "");
  const flag = String(formData.get("flag") || "") as PhaseFlag;
  const next = formData.get("value") === "true";
  if (!id || !PHASE_FLAGS.includes(flag)) return;
  const supabase = await requireAdmin();
  await supabase.from("cohorts").update({ [flag]: next }).eq("id", id);
  revalidatePath("/admin/cohorts");
  // These flags gate what candidates and judges see elsewhere.
  revalidatePath("/");
  revalidatePath("/demo-day-judges");
}

function PhaseToggle({
  cohortId,
  flag,
  value,
  label,
  icon: Icon,
}: {
  cohortId: string;
  flag: PhaseFlag;
  value: boolean;
  label: string;
  icon: typeof ClipboardCheck;
}) {
  return (
    <form action={togglePhaseFlagAction}>
      <input type="hidden" name="id" value={cohortId} />
      <input type="hidden" name="flag" value={flag} />
      <input type="hidden" name="value" value={value ? "false" : "true"} />
      <button
        type="submit"
        title={value ? "לחצו לסגירה" : "לחצו לפתיחה"}
        aria-pressed={value}
        className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
          value
            ? "border-transparent bg-brand/12 text-brand-ink hover:bg-brand/20"
            : "border-input bg-background text-muted-foreground hover:bg-muted"
        }`}
      >
        <Icon className="size-3" />
        {label}
        <span
          aria-hidden
          className={`inline-block size-1.5 rounded-full ${
            value ? "bg-brand" : "bg-gray-300"
          }`}
        />
        {value ? "פתוח" : "סגור"}
      </button>
    </form>
  );
}

export default async function AdminCohortsPage() {
  const supabase = await createClient();

  const { data: cohorts } = await supabase
    .from("cohorts")
    .select("*")
    .order("created_at", { ascending: true });

  const counts = await Promise.all(
    (cohorts || []).map(async (c) => {
      const [
        { count: candidateCount },
        { count: mentorCount },
        { count: ventureCount },
        { count: lectureCount },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("role", "candidate")
          .eq("cohort_id", c.id),
        supabase
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("role", "mentor")
          .eq("cohort_id", c.id),
        supabase
          .from("ventures")
          .select("*", { count: "exact", head: true })
          .eq("cohort_id", c.id),
        supabase
          .from("lectures")
          .select("*", { count: "exact", head: true })
          .eq("cohort_id", c.id),
      ]);
      return {
        id: c.id,
        candidates: candidateCount || 0,
        mentors: mentorCount || 0,
        ventures: ventureCount || 0,
        lectures: lectureCount || 0,
      };
    })
  );
  const countsById = new Map(counts.map((c) => [c.id, c]));

  return (
    <>
      <PageHeader
        title="מחזורים"
        description="מחזור אחד פעיל בכל רגע. שלבי התוכנית נפתחים לכל מחזור בנפרד."
      />

      <Section title="מחזור חדש">
        <form
          action={createCohortAction}
          className="flex flex-col gap-3 rounded-2xl bg-well p-4 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="cohort-name">שם המחזור</Label>
            <Input
              id="cohort-name"
              type="text"
              name="name"
              required
              placeholder="למשל: מחזור ג׳"
            />
          </div>
          <Button type="submit">
            <Plus />
            הוספה
          </Button>
        </form>
        <p className="mt-2 max-w-prose text-xs leading-relaxed text-muted-foreground">
          מחזור נוצר לא-פעיל. כדי להפוך אותו לברירת המחדל, לחצו "הפוך לפעיל".
          שאלון הסיכום ושיפוט ה-Demo Day סגורים כברירת מחדל. פותחים אותם
          כשהמחזור מגיע לשלב הזה.
        </p>
      </Section>

      <Section title="כל המחזורים">
        {!cohorts || cohorts.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="אין מחזורים עדיין"
            description="צרו את המחזור הראשון בטופס שלמעלה."
          />
        ) : (
          <div className="overflow-x-auto border-y border-line">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-muted-foreground">
                  <th className="py-2.5 pe-4 text-start font-medium">מחזור</th>
                  <th className="px-3 py-2.5 text-end font-medium">יזמים</th>
                  <th className="px-3 py-2.5 text-end font-medium">מנטורים</th>
                  <th className="px-3 py-2.5 text-end font-medium">מיזמים</th>
                  <th className="px-3 py-2.5 text-end font-medium">הרצאות</th>
                  <th className="px-3 py-2.5 text-start font-medium">נוצר</th>
                  <th className="px-3 py-2.5 text-start font-medium">שלבי התוכנית</th>
                  <th className="py-2.5 ps-3">
                    <span className="sr-only">פעולות</span>
                  </th>
                </tr>
              </thead>
              <tbody className="rows">
                {cohorts.map((c) => {
                  const stats = countsById.get(c.id);
                  return (
                    <tr key={c.id} className="align-middle">
                      <td className="py-3 pe-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold whitespace-nowrap text-foreground">
                            {c.name}
                          </span>
                          {c.is_active && (
                            <Badge variant="success">
                              <Check />
                              פעיל
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="tabular px-3 py-3 text-end text-foreground">
                        {stats?.candidates ?? 0}
                      </td>
                      <td className="tabular px-3 py-3 text-end text-foreground">
                        {stats?.mentors ?? 0}
                      </td>
                      <td className="tabular px-3 py-3 text-end text-foreground">
                        {stats?.ventures ?? 0}
                      </td>
                      <td className="tabular px-3 py-3 text-end text-foreground">
                        {stats?.lectures ?? 0}
                      </td>
                      <td className="tabular px-3 py-3 whitespace-nowrap text-muted-foreground">
                        {formatDate(c.created_at)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <PhaseToggle
                            cohortId={c.id}
                            flag="ending_checkin_open"
                            value={!!c.ending_checkin_open}
                            label="שאלון סיכום"
                            icon={ClipboardCheck}
                          />
                          <PhaseToggle
                            cohortId={c.id}
                            flag="demo_day_judging_open"
                            value={!!c.demo_day_judging_open}
                            label="שיפוט Demo Day"
                            icon={Trophy}
                          />
                        </div>
                      </td>
                      <td className="py-3 ps-3 text-end">
                        {!c.is_active && (
                          <form action={activateCohortAction}>
                            <input type="hidden" name="id" value={c.id} />
                            <Button type="submit" variant="outline" size="sm">
                              הפוך לפעיל
                            </Button>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}
