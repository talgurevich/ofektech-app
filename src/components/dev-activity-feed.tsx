"use client";

import { useEffect, useState } from "react";
import { formatRelativeHe } from "@/lib/utils";
import { GitBranch, ExternalLink } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const REPO = "talgurevich/ofektech-app";
const ENDPOINT = `https://api.github.com/repos/${REPO}/commits?per_page=5`;
// Re-fetch while the page is open: every 4 hours.
const REFRESH_INTERVAL_MS = 4 * 60 * 60 * 1000;

type CommitDto = {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: { name: string; date: string };
  };
  author: { login: string; avatar_url: string } | null;
};

function commitSubject(message: string): string {
  return message.split("\n")[0].trim();
}

function commitBody(message: string): string {
  const [, ...rest] = message.split("\n");
  return rest
    .filter((l) => !/^\s*Co-Authored-By/i.test(l))
    .join("\n")
    .trim();
}

export function DevActivityFeed() {
  const [commits, setCommits] = useState<CommitDto[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(ENDPOINT, {
          headers: { Accept: "application/vnd.github+json" },
        });
        if (!res.ok) {
          if (!cancelled) {
            setCommits([]);
            setLoading(false);
          }
          return;
        }
        const data = (await res.json()) as CommitDto[];
        if (!cancelled) {
          setCommits(data);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setCommits([]);
          setLoading(false);
        }
      }
    }

    load();
    const timer = setInterval(load, REFRESH_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  if (loading) {
    return (
      <div role="status" aria-label="טוען" dir="rtl">
        <Skeleton className="mb-4 h-6 w-48" />
        <div className="rows border-y border-line">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2 py-3.5">
              <Skeleton className="h-4" style={{ width: `${45 + ((i * 17) % 35)}%` }} />
              <Skeleton className="h-3 w-40" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!commits || commits.length === 0) return null;

  const latest = commits[0];
  const latestRelative = formatRelativeHe(latest.commit.author.date);

  return (
    <section dir="rtl">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-foreground">
            פעילות פיתוח אחרונה
          </h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {commits.length} עדכונים אחרונים, מתעדכן כל כמה שעות. השינוי האחרון{" "}
            {latestRelative}.
          </p>
        </div>
        <a
          href={`https://github.com/${REPO}/commits/main`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-brand-ink"
        >
          <GitBranch className="size-3.5" />
          <span dir="ltr">{REPO}</span>
          <ExternalLink className="size-3" />
        </a>
      </div>

      <ol className="rows border-y border-line">
        {commits.map((c) => {
          const subject = commitSubject(c.commit.message);
          const body = commitBody(c.commit.message);
          const when = formatRelativeHe(c.commit.author.date);
          const sha = c.sha.slice(0, 7);
          return (
            <li key={c.sha}>
              <a
                href={c.html_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 px-1 py-3 transition-colors hover:bg-muted"
              >
                <span
                  aria-hidden
                  className="mt-1.5 size-2 shrink-0 rounded-full bg-brand"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug font-medium text-foreground">
                    {subject}
                  </p>
                  {body && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed whitespace-pre-line text-muted-foreground">
                      {body}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-400">
                    <span dir="ltr" className="font-mono">
                      {sha}
                    </span>
                    <span>·</span>
                    <span>{when}</span>
                    {c.author?.login && (
                      <>
                        <span>·</span>
                        <span dir="ltr">@{c.author.login}</span>
                      </>
                    )}
                  </div>
                </div>
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
