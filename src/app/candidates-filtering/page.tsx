import { hasAccess, loadCandidates } from "@/lib/candidates-filtering";
import { EmptyState, Page, PageHeader } from "@/components/ui/page";
import { PasscodeGate } from "./gate";
import { CandidateList } from "./list";

export const dynamic = "force-dynamic";

export default async function CandidatesFilteringPage() {
  if (!(await hasAccess())) return <PasscodeGate next="/candidates-filtering" />;

  const data = await loadCandidates();
  if (!data) {
    return (
      <Page width="wide">
        <EmptyState
          title="לא נמצאו נתוני מועמדים"
          description="יש להעלות אותם עם scripts/upload-candidates-filtering.ts"
        />
      </Page>
    );
  }

  const items = data.candidates.map((c) => ({
    id: c.id,
    name: c.name,
    city: c.city,
    venture: c.stageA.venture,
    hasPartner: c.hasPartner.startsWith("כן"),
  }));

  return (
    <Page width="wide">
      <p className="mb-2 text-sm text-muted-foreground">OfekTech · מחזור ג׳</p>
      <PageHeader
        title={data.title}
        description={`${data.candidates.length} מועמדים · לחצו על מועמד לצפייה בכל הפרטים`}
      />

      <CandidateList items={items} />
    </Page>
  );
}
