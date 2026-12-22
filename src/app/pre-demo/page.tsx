import { createClient } from "@/lib/supabase/server";
import { Footer } from "@/components/footer";
import { Page, PageHeader } from "@/components/ui/page";
import { PreDemoFeedbackForm } from "./form";

export const metadata = {
  title: "משוב פרה-דמו — OfekTech",
  description: "מלאו משוב מובנה למיזם שאתם צופים בו",
};

export type VentureWithMembers = {
  id: string;
  name: string;
  members: string[];
};

export default async function PreDemoFeedbackPage() {
  const supabase = await createClient();

  // The open link is for the running cohort's Pre Demo Day only.
  const { data: cohort } = await supabase
    .from("cohorts")
    .select("id")
    .eq("is_active", true)
    .maybeSingle();

  const [{ data: ventures }, { data: members }] = await Promise.all([
    supabase
      .from("ventures")
      .select("id, name")
      .eq("cohort_id", cohort?.id ?? "00000000-0000-0000-0000-000000000000")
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

  const withMembers: VentureWithMembers[] = (ventures ?? []).map((v) => ({
    id: v.id,
    name: v.name,
    members: membersByVenture.get(v.id) ?? [],
  }));

  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto w-full max-w-2xl px-5 pt-6 md:px-10">
        <img src="/logo.png" alt="OfekTech" className="h-7 w-auto" />
      </header>

      <Page width="narrow" className="flex-1">
        <PageHeader
          title="משוב פרה-דמו"
          description="בחרו את המיזם שצפיתם בו והשאירו משוב מובנה. המשוב יעזור לצוות להתכונן טוב יותר ליום ההדגמה."
        />

        <PreDemoFeedbackForm ventures={withMembers} />
      </Page>

      <Footer />
    </div>
  );
}
