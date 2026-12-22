"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Plus,
  Eye,
  ChevronDown,
  ArrowRight,
  Briefcase,
  Mic2,
  BookOpen,
  Table2,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import { WORKBOOK_SHEETS } from "@/lib/workbook";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type VentureSummary = { id: string; name: string };
type Option = { href: string; label: string; icon: LucideIcon };

function createOptionsFor(ventureId: string): Option[] {
  return [
    {
      href: `/sessions/new?venture=${ventureId}`,
      label: "סיכום פגישה",
      icon: MessageSquare,
    },
    {
      href: `/workbook?venture=${ventureId}&sheet=tasks`,
      label: "משימה חדשה",
      icon: WORKBOOK_SHEETS.find((s) => s.key === "tasks")!.icon,
    },
    ...WORKBOOK_SHEETS.filter((s) => s.key !== "tasks" && !s.tbd).map((s) => ({
      href: `/workbook?venture=${ventureId}&sheet=${s.key}`,
      label: s.label,
      icon: s.icon,
    })),
  ];
}

function seeOptionsFor(ventureId: string): Option[] {
  return [
    { href: `/workbook?venture=${ventureId}`, label: "טבלת עבודה של המיזם", icon: Table2 },
    { href: `/guide?venture=${ventureId}`, label: "חוברת המיזם", icon: BookOpen },
    { href: `/ventures/${ventureId}`, label: "פרטי המיזם", icon: Briefcase },
  ];
}

const globalSeeOptions: Option[] = [
  { href: "/lectures", label: "סילבוס", icon: Mic2 },
  { href: "/profile#submitted-feedback", label: "המשובים שלי", icon: MessageSquare },
];

type Mode = "create" | "see";

export function MentorDashboardActions({ ventures }: { ventures: VentureSummary[] }) {
  const [open, setOpen] = useState<Mode | null>(null);
  const [selectedVentureId, setSelectedVentureId] = useState<string | null>(
    ventures.length === 1 ? ventures[0].id : null
  );

  function toggle(mode: Mode) {
    setOpen(open === mode ? null : mode);
  }

  const hasVentures = ventures.length > 0;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="lg"
          aria-expanded={open === "create"}
          disabled={!hasVentures}
          onClick={() => toggle("create")}
        >
          <Plus />
          יצירה
          <ChevronDown
            className={cn("transition-transform", open === "create" && "rotate-180")}
          />
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          aria-expanded={open === "see"}
          onClick={() => toggle("see")}
        >
          <Eye />
          תצוגה
          <ChevronDown
            className={cn("transition-transform", open === "see" && "rotate-180")}
          />
        </Button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {hasVentures
          ? "יצירה: הוספת משימה או משוב. תצוגה: מעבר לסעיף בתפריט."
          : "אין מיזמים משובצים, לכן אין כרגע מה ליצור. תצוגה: מעבר לסעיף בתפריט."}
      </p>

      {open === "create" && hasVentures && (
        <ActionPanel
          ventures={ventures}
          selectedVentureId={selectedVentureId}
          onSelectVenture={setSelectedVentureId}
          buildOptions={createOptionsFor}
          ventureTitle="לאיזה מיזם?"
          actionTitle="מה ליצור?"
        />
      )}
      {open === "see" && (
        <SeePanel
          ventures={ventures}
          selectedVentureId={selectedVentureId}
          onSelectVenture={setSelectedVentureId}
        />
      )}
    </div>
  );
}

/** The one panel of this block: a soft well holding the choices. */
function Panel({ children }: { children: React.ReactNode }) {
  return <div className="mt-4 rounded-2xl bg-well p-5">{children}</div>;
}

const chipClass =
  "inline-flex max-w-full items-center gap-2 rounded-full bg-background px-4 py-2 text-sm font-medium text-foreground ring-1 ring-line transition-colors hover:bg-primary hover:text-primary-foreground hover:ring-primary";

function ActionPanel({
  ventures,
  selectedVentureId,
  onSelectVenture,
  buildOptions,
  ventureTitle,
  actionTitle,
}: {
  ventures: VentureSummary[];
  selectedVentureId: string | null;
  onSelectVenture: (id: string) => void;
  buildOptions: (ventureId: string) => Option[];
  ventureTitle: string;
  actionTitle: string;
}) {
  if (!selectedVentureId) {
    return (
      <Panel>
        <VenturePickerInline
          ventures={ventures}
          title={ventureTitle}
          onSelect={onSelectVenture}
        />
      </Panel>
    );
  }
  const venture = ventures.find((v) => v.id === selectedVentureId);
  return (
    <Panel>
      <OptionsGrid
        title={actionTitle}
        ventureName={venture?.name}
        options={buildOptions(selectedVentureId)}
        onBack={ventures.length > 1 ? () => onSelectVenture("") : undefined}
      />
    </Panel>
  );
}

function SeePanel({
  ventures,
  selectedVentureId,
  onSelectVenture,
}: {
  ventures: VentureSummary[];
  selectedVentureId: string | null;
  onSelectVenture: (id: string) => void;
}) {
  const hasVentures = ventures.length > 0;

  if (hasVentures && !selectedVentureId) {
    return (
      <Panel>
        <VenturePickerInline
          ventures={ventures}
          title="בחרו מיזם לתצוגה"
          onSelect={onSelectVenture}
        />
        <div className="mt-5 border-t border-line pt-4">
          <p className="mb-3 text-sm font-semibold text-foreground">
            או פעולות כלליות
          </p>
          <div className="flex flex-wrap gap-2">
            {globalSeeOptions.map((opt) => (
              <OptionLink key={opt.href} option={opt} />
            ))}
          </div>
        </div>
      </Panel>
    );
  }

  const venture = hasVentures && selectedVentureId
    ? ventures.find((v) => v.id === selectedVentureId)
    : null;

  const ventureOptions = venture ? seeOptionsFor(venture.id) : [];
  const options = [...ventureOptions, ...globalSeeOptions];

  return (
    <Panel>
      <OptionsGrid
        title="לאן ללכת?"
        ventureName={venture?.name}
        options={options}
        onBack={hasVentures && ventures.length > 1 ? () => onSelectVenture("") : undefined}
      />
    </Panel>
  );
}

function VenturePickerInline({
  ventures,
  title,
  onSelect,
}: {
  ventures: VentureSummary[];
  title: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div>
      <p className="mb-3 text-sm font-semibold text-foreground">{title}</p>
      <div className="flex flex-wrap gap-2">
        {ventures.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => onSelect(v.id)}
            className={cn(chipClass, "cursor-pointer")}
          >
            <span className="truncate">{v.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function OptionsGrid({
  title,
  ventureName,
  options,
  onBack,
}: {
  title: string;
  ventureName?: string;
  options: Option[];
  onBack?: () => void;
}) {
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="text-sm font-semibold text-foreground">
          {title}
          {ventureName && (
            <span className="ms-2 font-normal text-muted-foreground">
              {ventureName}
            </span>
          )}
        </p>
        {onBack && (
          <Button type="button" variant="ghost" size="xs" onClick={onBack}>
            <ArrowRight />
            החלפת מיזם
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <OptionLink key={opt.href} option={opt} />
        ))}
      </div>
    </div>
  );
}

function OptionLink({ option }: { option: Option }) {
  const Icon = option.icon;
  return (
    <Link href={option.href} className={chipClass}>
      <Icon className="size-4 shrink-0" />
      <span className="truncate">{option.label}</span>
    </Link>
  );
}
