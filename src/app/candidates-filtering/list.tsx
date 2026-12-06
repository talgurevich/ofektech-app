"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, MapPin, Search, Users } from "lucide-react";

export type CandidateListItem = {
  id: number;
  name: string;
  city: string;
  venture: string;
  status: string;
  hasPartner: boolean;
};

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "התקבל"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
      : status.includes("נדח") || status.includes("לא")
        ? "bg-red-50 text-red-700 ring-red-600/20"
        : "bg-amber-50 text-amber-700 ring-amber-600/20";
  if (!status) return null;
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone}`}>
      {status}
    </span>
  );
}

export function CandidateList({ items }: { items: CandidateListItem[] }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((c) =>
      [c.name, c.city, c.venture].some((f) => f.toLowerCase().includes(s))
    );
  }, [q, items]);

  return (
    <>
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="חיפוש לפי שם, עיר או מיזם"
          className="w-full rounded-xl border border-gray-200 bg-white py-3 pr-10 pl-4 text-base outline-none focus:border-[#1a2744] focus:ring-2 focus:ring-[#1a2744]/15"
        />
      </div>

      <ul className="grid gap-3 sm:grid-cols-2">
        {filtered.map((c) => (
          <li key={c.id}>
            <Link
              href={`/candidates-filtering/${c.id}`}
              className="group flex h-full gap-3 rounded-2xl border border-gray-200 bg-white p-4 transition hover:border-[#1a2744]/40 hover:shadow-sm active:bg-gray-50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1a2744] text-sm font-bold text-white">
                {c.id}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-[#1a2744] leading-snug">{c.name}</h2>
                  <StatusBadge status={c.status} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                  {c.city && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {c.city}
                    </span>
                  )}
                  {c.hasPartner && (
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      עם שותף.ה
                    </span>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-gray-700">{c.venture}</p>
              </div>
              <ChevronLeft className="mt-2 h-4 w-4 shrink-0 self-center text-gray-300 transition group-hover:text-[#1a2744]" />
            </Link>
          </li>
        ))}
      </ul>
      {filtered.length === 0 && (
        <p className="py-10 text-center text-sm text-gray-500">לא נמצאו מועמדים</p>
      )}
    </>
  );
}
