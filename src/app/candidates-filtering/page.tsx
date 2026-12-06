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
    status: c.stageA.status,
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

      {data.cohortInsights && (
        <details className="group mb-6 rounded-2xl border border-gray-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 sm:px-5 font-semibold text-[#1a2744]">
            תובנות רוחב על המועמדים
            <span className="text-gray-400 transition group-open:rotate-180">▾</span>
          </summary>
          <div className="whitespace-pre-wrap border-t border-gray-100 px-4 py-4 sm:px-5 text-[15px] leading-7 text-gray-700">
            {data.cohortInsights}
          </div>
        </details>
      )}

      <CandidateList items={items} />
    </main>
  );
}
