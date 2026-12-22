"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The "ventures" figure of the mentor's stat strip. It is laid out like a
 * `Stat`, and pressing the figure opens the list of the mentor's ventures.
 */
export function VentureKpiCard({ ventures }: { ventures: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div className="relative min-w-0 px-5 py-1 first:ps-0" ref={ref}>
      <dt className="text-sm text-muted-foreground">מיזמים</dt>
      <dd className="mt-1">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={`${ventures.length} מיזמים, הצגת הרשימה`}
          className="group inline-flex cursor-pointer items-end gap-1.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <span className="tabular font-display text-4xl leading-none font-bold text-foreground">
            {ventures.length}
          </span>
          <ChevronDown
            className={cn(
              "mb-1 size-4 text-gray-400 transition-transform group-hover:text-foreground",
              open && "rotate-180"
            )}
          />
        </button>
      </dd>

      {open && (
        <div className="absolute start-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl bg-popover shadow-lift ring-1 ring-line">
          <p className="border-b border-line px-4 py-3 text-sm font-semibold text-foreground">
            המיזמים שלי
          </p>
          <div className="max-h-60 overflow-y-auto p-1.5">
            {ventures.length === 0 && (
              <p className="px-2.5 py-2 text-sm text-muted-foreground">
                אין מיזמים משובצים
              </p>
            )}
            {ventures.map((v) => (
              <Link
                key={v.id}
                href={`/ventures/${v.id}`}
                className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                onClick={() => setOpen(false)}
              >
                <span className="min-w-0 truncate">{v.name}</span>
                <ChevronLeft className="size-3.5 shrink-0 text-gray-400" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
