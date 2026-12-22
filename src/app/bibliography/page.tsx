import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Page, PageHeader, Section, Rows, EmptyState } from "@/components/ui/page";
import {
  Library,
  BookOpen,
  FileText,
  Video as VideoIcon,
  Headphones,
  Link2,
  ExternalLink,
  Paperclip,
} from "lucide-react";

function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
import type { BibliographyEntry, BibliographyKind, Cohort } from "@/lib/types";

const KIND_LABELS: Record<BibliographyKind, string> = {
  book: "ספר",
  article: "מאמר",
  video: "וידאו",
  podcast: "פודקאסט",
  other: "אחר",
};

function KindIcon({ kind, className }: { kind: BibliographyKind; className?: string }) {
  switch (kind) {
    case "book":
      return <BookOpen className={className} />;
    case "article":
      return <FileText className={className} />;
    case "video":
      return <VideoIcon className={className} />;
    case "podcast":
      return <Headphones className={className} />;
    default:
      return <Link2 className={className} />;
  }
}

export default async function BibliographyPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, cohort_id")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/not-registered");

  if (profile.role === "admin") redirect("/admin/bibliography");

  let query = supabase
    .from("bibliography_entries")
    .select("*, cohort:cohorts(id, name, is_active, created_at)")
    .order("created_at", { ascending: false });

  if (profile.role === "candidate") {
    if (!profile.cohort_id) {
      query = query.eq("cohort_id", "00000000-0000-0000-0000-000000000000");
    } else {
      query = query.eq("cohort_id", profile.cohort_id);
    }
  } else if (profile.role === "mentor") {
    const { data: assignments } = await supabase
      .from("mentor_assignments")
      .select("venture:ventures(cohort_id)")
      .eq("mentor_id", user.id);
    const cohortIds = Array.from(
      new Set(
        (assignments || [])
          .map((a) => {
            const v = a.venture as
              | { cohort_id: string | null }
              | { cohort_id: string | null }[]
              | null;
            if (!v) return null;
            if (Array.isArray(v)) return v[0]?.cohort_id ?? null;
            return v.cohort_id ?? null;
          })
          .filter((c): c is string => !!c)
      )
    );
    if (cohortIds.length === 0) {
      query = query.eq("cohort_id", "00000000-0000-0000-0000-000000000000");
    } else {
      query = query.in("cohort_id", cohortIds);
    }
  }
  // Visitor: no extra filter; RLS lets them read all.

  const { data: entriesRaw } = await query;
  const entries = (entriesRaw || []) as (BibliographyEntry & {
    cohort: Cohort | null;
  })[];

  // Group by cohort (active first, then by created_at descending)
  type Group = {
    key: string;
    title: string;
    isActive: boolean;
    createdAt: string;
    items: typeof entries;
  };
  const groupMap = new Map<string, Group>();
  for (const e of entries) {
    const key = e.cohort?.id || e.cohort_id || "__unassigned__";
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        key,
        title: e.cohort?.name || "ללא מחזור",
        isActive: !!e.cohort?.is_active,
        createdAt: e.cohort?.created_at || "",
        items: [],
      });
    }
    groupMap.get(key)!.items.push(e);
  }
  const groups = Array.from(groupMap.values()).sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return (b.createdAt || "").localeCompare(a.createdAt || "");
  });

  const showCohortHeaders = groups.length > 1;

  const linkClass =
    "inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-brand-ink hover:underline";

  return (
    <Page>
      <PageHeader
        title="ביבליוגרפיה"
        description="חומרי קריאה, צפייה והאזנה לחברי המחזור"
      />

      {entries.length === 0 ? (
        <EmptyState
          icon={Library}
          title="אין פריטים בביבליוגרפיה עדיין"
          description="כשהצוות יוסיף חומרי קריאה, צפייה או האזנה, הם יופיעו כאן."
        />
      ) : (
        groups.map((group) => (
          <Section
            key={group.key}
            title={
              showCohortHeaders ? (
                <span className="inline-flex items-center gap-2">
                  {group.title}
                  {group.isActive && <Badge variant="success">פעיל</Badge>}
                </span>
              ) : undefined
            }
            description={
              showCohortHeaders ? `${group.items.length} פריטים` : undefined
            }
          >
            <Rows>
              {group.items.map((entry) => (
                <div key={entry.id} className="flex items-start gap-4 py-5">
                  {entry.cover_url ? (
                    <img
                      src={entry.cover_url}
                      alt=""
                      className="size-16 shrink-0 rounded-xl bg-well object-cover"
                    />
                  ) : (
                    <KindIcon
                      kind={entry.kind}
                      className="mt-0.5 size-5 shrink-0 text-gray-400"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="min-w-0 font-semibold text-foreground">
                        {entry.title}
                      </p>
                      <Badge variant="ink" className="shrink-0">
                        {KIND_LABELS[entry.kind] || entry.kind}
                      </Badge>
                    </div>
                    {entry.author && (
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {entry.author}
                      </p>
                    )}
                    {entry.description && (
                      <p className="mt-2 max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                        {entry.description}
                      </p>
                    )}
                    {(entry.url || entry.file_url) && (
                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
                        {entry.url && (
                          <a
                            href={entry.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={linkClass}
                          >
                            <ExternalLink className="size-4 shrink-0" />
                            פתיחת הקישור
                          </a>
                        )}
                        {entry.file_url && (
                          <a
                            href={entry.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={linkClass}
                          >
                            <Paperclip className="size-4 shrink-0" />
                            <span className="truncate">
                              {entry.file_name || "הורדת הקובץ"}
                            </span>
                            {entry.file_size && (
                              <span className="shrink-0 text-xs font-normal text-gray-500">
                                ({formatBytes(entry.file_size)})
                              </span>
                            )}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </Rows>
          </Section>
        ))
      )}
    </Page>
  );
}
