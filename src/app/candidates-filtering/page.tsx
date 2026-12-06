import { hasAccess, loadCandidates } from "@/lib/candidates-filtering";
import { PasscodeGate } from "./gate";
import { CandidateList } from "./list";

export const dynamic = "force-dynamic";

export default async function CandidatesFilteringPage() {
  if (!(await hasAccess())) return <PasscodeGate next="/candidates-filtering" />;

  const data = await loadCandidates();
  if (!data) {
    return (
      <main className="px-4 py-16 text-center text-gray-600">
        לא נמצאו נתוני מועמדים. יש להעלות אותם עם scripts/upload-candidates-filtering.ts
      </main>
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
    <main className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-wide text-[#1a2744]/60">OfekTech · מחזור ג׳</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1a2744]">{data.title}</h1>
        <p className="mt-1 text-sm text-gray-500">
          {data.candidates.length} מועמדים · לחצו על מועמד לצפייה בכל הפרטים
        </p>
      </header>


      <CandidateList items={items} />
    </main>
  );
}
