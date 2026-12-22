import { createClient } from "@/lib/supabase/server";
import { Footer } from "@/components/footer";
import { EmptyState, Page, PageHeader } from "@/components/ui/page";
import { DemoDayJudgeForm } from "./form";
import { byPitchOrder, isJudgeableVenture } from "@/lib/demo-day-ventures";

// Judging opens and closes per cohort from /admin/cohorts.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "שיפוט Demo Day — OfekTech",
  description: "טופס שיפוט לפאנל השופטים של יום ההדגמה",
};

export type JudgeVenture = {
  id: string;
  name: string;
  members: string[];
};

export default async function DemoDayJudgesPage() {
  const supabase = await createClient();

  // Judges only score the current cohort's ventures.
  const { data: cohort } = await supabase
    .from("cohorts")
    .select("id, name, demo_day_judging_open")
    .eq("is_active", true)
    .maybeSingle();

  if (!cohort?.demo_day_judging_open) {
    return (
      <Frame>
        <PageHeader
          title="שיפוט Demo Day"
          description="טופס השיפוט אינו פתוח כרגע. תודה רבה לכל השופטים."
        />
      </Frame>
    );
  }

  const [{ data: ventureRows }, { data: members }] = await Promise.all([
    supabase
      .from("ventures")
      .select("id, name")
      .eq("cohort_id", cohort.id)
      .order("name"),
    supabase
      .from("profiles")
      .select("full_name, venture_id")
      .eq("role", "candidate")
      .not("venture_id", "is", null),
  ]);

  const membersByVenture = new Map<string, string[]>();
  for (const m of members ?? []) {
    if (!m.venture_id) continue;
    const arr = membersByVenture.get(m.venture_id) ?? [];
    if (m.full_name?.trim()) arr.push(m.full_name);
    membersByVenture.set(m.venture_id, arr);
  }

  const ventures: JudgeVenture[] = (ventureRows ?? [])
    .filter((v) => isJudgeableVenture(v.name))
    .sort(byPitchOrder)
    .map((v) => ({
      id: v.id,
      name: v.name,
      members: membersByVenture.get(v.id) ?? [],
    }));

  return (
    <Frame>
      <PageHeader
        title="שיפוט Demo Day"
        description="בחרו את המיזם שהרגע הציג, הזינו את שמכם ודרגו. אפשר לחזור למיזם שכבר דירגתם ולעדכן את הציון."
      />

      {ventures.length === 0 ? (
        <EmptyState title="אין מיזמים במחזור הפעיל." />
      ) : (
        <DemoDayJudgeForm ventures={ventures} />
      )}
    </Frame>
  );
}

/** The signed-out frame: logo, content, quiet footer. */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto w-full max-w-2xl px-5 pt-6 md:px-10">
        <img src="/logo.png" alt="OfekTech" className="h-7 w-auto" />
      </header>
      <Page width="narrow" className="flex-1">
        {children}
      </Page>
      <Footer />
    </div>
  );
}
