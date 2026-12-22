"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, MapPin, Search, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { EmptyState, Row, Rows } from "@/components/ui/page";

export type CandidateListItem = {
  id: number;
  name: string;
  city: string;
  venture: string;
  hasPartner: boolean;
};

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
      <div className="relative mb-6 max-w-xl">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="חיפוש לפי שם, עיר או מיזם"
          aria-label="חיפוש לפי שם, עיר או מיזם"
          className="h-12 ps-10"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="לא נמצאו מועמדים"
          description="נסו לחפש לפי שם אחר, עיר או מילה מתיאור המיזם."
        />
      ) : (
        <Rows>
          {filtered.map((c) => (
            <Link key={c.id} href={`/candidates-filtering/${c.id}`} className="group block">
              <Row interactive className="items-start gap-3 py-4 sm:gap-5">
                <span className="tabular w-8 shrink-0 pt-0.5 text-sm text-gray-400">
                  {c.id}
                </span>
                <div className="min-w-0 flex-1 sm:flex sm:gap-6">
                  <div className="sm:w-56 sm:shrink-0">
                    <h2 className="leading-snug font-semibold text-foreground">{c.name}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      {c.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" />
                          {c.city}
                        </span>
                      )}
                      {c.hasPartner && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3.5" />
                          עם שותף.ה
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-2 min-w-0 flex-1 text-sm leading-6 text-gray-700 sm:mt-0">
                    {c.venture}
                  </p>
                </div>
                <ChevronLeft className="size-4 shrink-0 self-center text-gray-300 transition-colors group-hover:text-foreground" />
              </Row>
            </Link>
          ))}
        </Rows>
      )}
    </>
  );
}
