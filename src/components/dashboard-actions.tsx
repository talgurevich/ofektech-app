"use client";

import Link, { useLinkStatus } from "next/link";
import { MessageSquare, Plus, type LucideIcon } from "lucide-react";
import { WORKBOOK_SHEETS } from "@/lib/workbook";

type Option = { href: string; label: string; icon: LucideIcon };

const createOptions: Option[] = [
  { href: "/sessions/new", label: "סיכום פגישת מנטורינג", icon: MessageSquare },
  ...WORKBOOK_SHEETS.map((s) => ({
    href: `/workbook?sheet=${s.key}`,
    label: s.label,
    icon: s.icon,
  })),
];

function ChipIcon({ icon: Icon }: { icon: LucideIcon }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <span
      aria-hidden
      className="size-4 shrink-0 animate-spin rounded-full border-2 border-brand-strong border-e-transparent"
    />
  ) : (
    <Icon className="size-4 shrink-0 text-gray-500 transition-colors group-hover:text-ink" />
  );
}

/** Shortcuts to the things a venture adds most often. */
export function DashboardActions() {
  return (
    <ul className="flex flex-wrap gap-2">
      {createOptions.map((opt) => (
        <li key={opt.href}>
          <Link
            href={opt.href}
            className="group inline-flex h-10 items-center gap-2 rounded-full border border-input ps-3.5 pe-3 text-sm font-medium text-foreground transition-colors hover:border-ink/40 hover:bg-muted"
          >
            <ChipIcon icon={opt.icon} />
            {opt.label}
            <Plus className="size-3.5 text-gray-400" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
