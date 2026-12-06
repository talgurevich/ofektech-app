import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { extractUrl, hasAccess, loadCandidates, type QA } from "@/lib/candidates-filtering";
import { PasscodeGate } from "../gate";
import { StatusBadge } from "../list";

export const dynamic = "force-dynamic";

const SECTIONS = [
  { key: "about", title: "על המועמד.ת" },
  { key: "venture", title: "המיזם" },
  { key: "team", title: "צוות" },
  { key: "extra", title: "לסיום" },
] as const;

function whatsappHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits.startsWith("0") ? "972" + digits.slice(1) : digits}`;
}

function Answer({ item }: { item: QA }) {
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <dt className="text-sm font-semibold text-[#1a2744]">{item.q}</dt>
      <dd className="mt-1.5 whitespace-pre-wrap break-words text-[15px] leading-7 text-gray-700">
        {item.a || <span className="text-gray-400">—</span>}
      </dd>
    </div>
  );
}

export default async function CandidatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await hasAccess())) return <PasscodeGate next={`/candidates-filtering/${id}`} />;

  const data = await loadCandidates();
  const list = data?.candidates ?? [];
  const idx = list.findIndex((c) => String(c.id) === id);
  if (idx === -1) notFound();
  const c = list[idx];
  const prev = list[idx - 1];
  const next = list[idx + 1];

  const socialUrl = extractUrl(c.social);
  const wa = whatsappHref(c.phone);
  const sections = SECTIONS.map((s) => ({
    ...s,
    items: c.sections[s.key].filter((qa) => s.key !== "team" || qa.a),
  })).filter((s) => s.items.some((qa) => qa.a));

  return (
    <main className="mx-auto max-w-3xl px-4 pb-28 pt-4 sm:pb-16 sm:pt-8">
      <Link
        href="/candidates-filtering"
        className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-[#1a2744]"
      >
        <ArrowRight className="h-4 w-4" />
        כל המועמדים
      </Link>

      {/* Header */}
      <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-400">מועמד #{c.id}</p>
            <h1 className="text-2xl font-bold leading-tight text-[#1a2744]">{c.name}</h1>
          </div>
          <StatusBadge status={c.stageA.status} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500">
          {c.city && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {c.city}
            </span>
          )}
          {c.submittedAt && <span>הוגש: {c.submittedAt.slice(0, 10).split("-").reverse().join(".")}</span>}
        </div>
        {c.program && <p className="mt-3 text-sm text-gray-700"><span className="font-medium">תוכנית במפליגים:</span> {c.program}</p>}

        <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {c.phone && (
            <a href={`tel:${c.phone}`} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50" dir="ltr">
              <Phone className="h-4 w-4" />
              {c.phone}
            </a>
          )}
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
              <MessageCircle className="h-4 w-4" />
              וואטסאפ
            </a>
          )}
          {c.email && (
            <a href={`mailto:${c.email}`} className="col-span-2 inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50" dir="ltr">
              <Mail className="h-4 w-4 shrink-0" />
              <span className="truncate">{c.email}</span>
            </a>
          )}
          {socialUrl ? (
            <a href={socialUrl} target="_blank" rel="noreferrer" className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
              <ExternalLink className="h-4 w-4" />
              פרופיל ברשתות
            </a>
          ) : (
            c.social && <p className="col-span-2 text-sm text-gray-500">רשתות: {c.social}</p>
          )}
        </div>
      </section>

      {/* Stage A review */}
      <section className="mt-4 rounded-2xl border border-[#1a2744]/15 bg-[#1a2744]/[0.03] p-5 sm:p-6">
        <h2 className="mb-3 text-lg font-bold text-[#1a2744]">סיכום שלב א׳</h2>
        <dl className="space-y-4">
          {[
            { q: "תחום המיזם / רעיון מרכזי", a: c.stageA.venture },
            { q: "מאפיין היזם ורקע", a: c.stageA.profile },
            { q: "דגשים לליווי / הערות בדיקה", a: c.stageA.notes },
          ].map((item) => (
            <div key={item.q}>
              <dt className="text-sm font-semibold text-[#1a2744]">{item.q}</dt>
              <dd className="mt-1 whitespace-pre-wrap text-[15px] leading-7 text-gray-700">{item.a || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Jump links */}
      <nav className="sticky top-0 z-10 -mx-4 mt-4 flex gap-2 overflow-x-auto bg-[#f4f6f9]/95 px-4 py-2 backdrop-blur">
        {sections.map((s) => (
          <a key={s.key} href={`#${s.key}`} className="shrink-0 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 hover:border-[#1a2744]/40">
            {s.title}
          </a>
        ))}
      </nav>

      {/* Full application */}
      {sections.map((s) => (
        <section key={s.key} id={s.key} className="mt-3 scroll-mt-16 rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-bold text-[#1a2744]">{s.title}</h2>
          <dl className="divide-y divide-gray-100">
            {s.items.map((qa) => (
              <Answer key={qa.q} item={qa} />
            ))}
          </dl>
        </section>
      ))}

      {/* Prev / next — fixed bar on mobile, inline on desktop */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mt-6 sm:border-0 sm:bg-transparent sm:p-0">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          {prev ? (
            <Link href={`/candidates-filtering/${prev.id}`} className="inline-flex min-w-0 items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
              <ChevronRight className="h-4 w-4 shrink-0" />
              <span className="truncate">{prev.name}</span>
            </Link>
          ) : <span />}
          {next ? (
            <Link href={`/candidates-filtering/${next.id}`} className="inline-flex min-w-0 items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50">
              <span className="truncate">{next.name}</span>
              <ChevronLeft className="h-4 w-4 shrink-0" />
            </Link>
          ) : <span />}
        </div>
      </div>
    </main>
  );
}
