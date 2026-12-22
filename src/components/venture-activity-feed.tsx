import Link from "next/link";
import {
  Activity,
  Briefcase,
  CheckCircle2,
  Circle,
  FileText,
  MessageSquare,
  Mic2,
  Table2,
  Trash2,
  UserCircle,
  type LucideIcon,
} from "lucide-react";
import type { ActivityKind, VentureActivity } from "@/lib/types";
import { formatRelativeHe } from "@/lib/utils";

type Audience = "admin" | "mentor";

function hrefForActivity(
  item: VentureActivity,
  audience: Audience
): string | null {
  const meta = item.metadata || {};
  const sessionId = typeof meta.session_id === "string" ? meta.session_id : null;
  const lectureId = typeof meta.lecture_id === "string" ? meta.lecture_id : null;
  const sheetKey = typeof meta.sheet_key === "string" ? meta.sheet_key : null;

  switch (item.kind) {
    case "workbook_added":
    case "workbook_updated":
    case "workbook_deleted":
    case "workbook_task_done":
    case "workbook_task_reopened":
      return `/workbook?venture=${item.venture_id}${
        sheetKey ? `&sheet=${sheetKey}` : ""
      }`;
    case "session_feedback":
    case "meeting_summary_submitted":
      return sessionId ? `/sessions/${sessionId}/feedback` : null;
    case "lecture_feedback":
      return lectureId ? `/lectures/${lectureId}` : null;
    case "profile_updated":
      return item.actor_id ? `/profile/${item.actor_id}` : null;
    case "guide_updated":
      return audience === "admin" && item.actor_id
        ? `/admin/candidates/${item.actor_id}`
        : `/ventures/${item.venture_id}`;
    default:
      return null;
  }
}

const KIND_ICON: Record<ActivityKind, LucideIcon> = {
  workbook_added: Table2,
  workbook_updated: Table2,
  workbook_deleted: Trash2,
  workbook_task_done: CheckCircle2,
  workbook_task_reopened: Circle,
  profile_updated: UserCircle,
  guide_updated: FileText,
  lecture_feedback: Mic2,
  session_feedback: MessageSquare,
  meeting_summary_submitted: FileText,
};

const KIND_TINT: Record<ActivityKind, string> = {
  workbook_added: "text-brand-ink",
  workbook_updated: "text-gray-400",
  workbook_deleted: "text-destructive",
  workbook_task_done: "text-brand-ink",
  workbook_task_reopened: "text-warning-ink",
  profile_updated: "text-gray-400",
  guide_updated: "text-gray-400",
  lecture_feedback: "text-gray-400",
  session_feedback: "text-brand-ink",
  meeting_summary_submitted: "text-brand-ink",
};

// Collapse consecutive activities from the same actor with the same kind on
// the same venture (e.g. a burst of profile edits) into a single row showing
// the most recent timestamp and a "×N" badge.
function dedupe(items: VentureActivity[]): (VentureActivity & { repeats?: number })[] {
  const out: (VentureActivity & { repeats?: number })[] = [];
  for (const item of items) {
    const last = out[out.length - 1];
    if (
      last &&
      last.kind === item.kind &&
      last.actor_id === item.actor_id &&
      last.venture_id === item.venture_id &&
      last.summary === item.summary
    ) {
      last.repeats = (last.repeats ?? 1) + 1;
      continue;
    }
    out.push({ ...item });
  }
  return out;
}

export function VentureActivityFeed({
  items,
  emptyLabel = "אין פעילות אחרונה",
  showVenture = false,
  audience,
}: {
  items: VentureActivity[];
  emptyLabel?: string;
  showVenture?: boolean;
  audience?: Audience;
}) {
  if (items.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Activity className="size-4 text-gray-400" />
        <span>{emptyLabel}</span>
      </p>
    );
  }

  const collapsed = dedupe(items);

  return (
    <ul className="rows border-y border-line">
      {collapsed.map((item) => {
        const Icon = KIND_ICON[item.kind] || Activity;
        const tint = KIND_TINT[item.kind] || "text-gray-400";
        const actorName = item.actor?.full_name || "חבר מיזם";
        const rowLabel =
          typeof item.metadata?.row_label === "string"
            ? (item.metadata.row_label as string)
            : null;
        const ventureName = showVenture ? item.venture?.name : null;
        const href = audience ? hrefForActivity(item, audience) : null;

        const body = (
          <>
            <Icon className={`mt-0.5 size-4 shrink-0 ${tint}`} />
            <div className="min-w-0 flex-1">
              <p className="leading-snug text-foreground">
                <span className="font-medium">{actorName}</span>{" "}
                <span className="text-muted-foreground">{item.summary}</span>
                {rowLabel && (
                  <span className="text-muted-foreground">{`: ${rowLabel}`}</span>
                )}
                {item.repeats && item.repeats > 1 && (
                  <span className="text-gray-400">{` × ${item.repeats}`}</span>
                )}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                <span>{formatRelativeHe(item.created_at)}</span>
                {ventureName && (
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="size-3" />
                    {ventureName}
                  </span>
                )}
              </p>
            </div>
          </>
        );

        return (
          <li key={item.id} className="text-sm">
            {href ? (
              <Link
                href={href}
                className="-mx-3 flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted"
              >
                {body}
              </Link>
            ) : (
              <div className="flex items-start gap-3 py-2.5">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
