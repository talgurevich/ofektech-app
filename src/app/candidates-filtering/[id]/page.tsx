import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { extractUrl, hasAccess, loadCandidates, type QA } from "@/lib/candidates-filtering";
import { Page, PageHeader, Section } from "@/components/ui/page";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { PasscodeGate } from "../gate";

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
    <div className="py-4">
      <dt className="text-sm font-semibold text-foreground">{item.q}</dt>
      <dd className="mt-1.5 max-w-[68ch] text-[15px] leading-7 break-words whitespace-pre-wrap text-gray-700">
        {item.a || <span className="text-gray-400">—</span>}
      </dd>
    </div>
  );
}

const CONTACT = cn(buttonVariants({ variant: "outline" }), "min-w-0");
const PAGER =
  "inline-flex h-10 min-w-0 items-center gap-1 rounded-full border border-input bg-background px-4 text-sm text-foreground transition-colors hover:border-ink/40 hover:bg-muted";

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
    // No entry animation here: a transform on the frame would briefly un-fix the
    // previous/next bar on phones.
    <Page className="max-w-3xl animate-none pb-28 sm:pb-16">
      <PageHeader
        back={{ href: "/candidates-filtering", label: "כל המועמדים" }}
        title={c.name}
        description={
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="tabular">מועמד #{c.id}</span>
            {c.city && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" />
                {c.city}
              </span>
            )}
            {c.submittedAt && (
              <span className="tabular">
                הוגש: {c.submittedAt.slice(0, 10).split("-").reverse().join(".")}
              </span>
            )}
          </span>
        }
      >
        {c.program && (
          <p className="mb-4 text-sm text-gray-700">
            <span className="font-medium text-foreground">תוכנית במפליגים:</span> {c.program}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {c.phone && (
            <a href={`tel:${c.phone}`} className={CONTACT} dir="ltr">
              <Phone />
              {c.phone}
            </a>
          )}
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className={CONTACT}>
              <MessageCircle />
              וואטסאפ
            </a>
          )}
          {c.email && (
            <a href={`mailto:${c.email}`} className={cn(CONTACT, "col-span-2")} dir="ltr">
              <Mail />
              <span className="truncate">{c.email}</span>
            </a>
          )}
          {socialUrl ? (
            <a
              href={socialUrl}
              target="_blank"
              rel="noreferrer"
              className={cn(CONTACT, "col-span-2")}
            >
              <ExternalLink />
              פרופיל ברשתות
            </a>
          ) : (
            c.social && (
              <p className="col-span-2 self-center text-sm text-muted-foreground">
                רשתות: {c.social}
              </p>
            )
          )}
        </div>
      </PageHeader>

      {/* Stage A review */}
      <section className="rounded-2xl bg-well p-5 sm:p-6">
        <h2 className="mb-3 text-lg font-semibold text-foreground">סיכום שלב א׳</h2>
        <dl className="space-y-4">
          {[
            { q: "תחום המיזם / רעיון מרכזי", a: c.stageA.venture },
            { q: "מאפיין היזם ורקע", a: c.stageA.profile },
          ].map((item) => (
            <div key={item.q}>
              <dt className="text-sm font-semibold text-foreground">{item.q}</dt>
              <dd className="mt-1 text-[15px] leading-7 whitespace-pre-wrap text-gray-700">
                {item.a || "—"}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Jump links */}
      <nav className="sticky top-0 z-10 -mx-5 mt-6 flex gap-2 overflow-x-auto bg-background/95 px-5 py-2.5 backdrop-blur">
        {sections.map((s) => (
          <a
            key={s.key}
            href={`#${s.key}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9")}
          >
            {s.title}
          </a>
        ))}
      </nav>

      {/* Full application */}
      {sections.map((s) => (
        <Section key={s.key} id={s.key} title={s.title} className="mt-10 scroll-mt-16 first:mt-10">
          <dl className="rows border-y border-line">
            {s.items.map((qa) => (
              <Answer key={qa.q} item={qa} />
            ))}
          </dl>
        </Section>
      ))}

      {/* Prev / next — fixed bar on mobile, inline on desktop */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-background/95 px-5 py-3 backdrop-blur sm:static sm:mt-12 sm:border-0 sm:bg-transparent sm:p-0">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          {prev ? (
            <Link href={`/candidates-filtering/${prev.id}`} className={PAGER}>
              <ChevronRight className="size-4 shrink-0" />
              <span className="truncate">{prev.name}</span>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/candidates-filtering/${next.id}`} className={PAGER}>
              <span className="truncate">{next.name}</span>
              <ChevronLeft className="size-4 shrink-0" />
            </Link>
          ) : (
            <span />
          )}
        </div>
      </div>
    </Page>
  );
}
