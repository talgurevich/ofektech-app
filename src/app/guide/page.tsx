"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Page, PageHeader, Rows, EmptyState } from "@/components/ui/page";
import { ListSkeleton } from "@/components/skeletons";
import { BookOpen, Check, ChevronDown, Presentation } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import type { GuideChapter, VentureChapterEntry } from "@/lib/types";
import { logActivity } from "@/lib/activity";

export default function GuidePage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <GuidePageInner />
    </Suspense>
  );
}

function LoadingState() {
  return (
    <Page>
      <ListSkeleton bare rows={8} />
    </Page>
  );
}

function GenerateDeckButton({ ventureId }: { ventureId: string }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/ventures/${ventureId}/pitch-deck`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pitch-deck.pptx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error("שגיאה ביצירת המצגת. נסו שוב.");
      console.error(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button variant="outline" onClick={download} loading={busy}>
      {!busy && <Presentation />}
      הפקת מצגת משקיעים
    </Button>
  );
}

function GuidePageInner() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const ventureParam = searchParams.get("venture");
  const [chapters, setChapters] = useState<GuideChapter[]>([]);
  const [entries, setEntries] = useState<Record<string, VentureChapterEntry>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [ventureId, setVentureId] = useState<string | null>(null);
  const [ventureName, setVentureName] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [noVenture, setNoVenture] = useState(false);
  const [notAuthorized, setNotAuthorized] = useState(false);
  // Per-chapter local draft text. Persists only when the user clicks the V
  // button (or hits Cmd/Ctrl+Enter); not on keystroke or blur.
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, venture_id")
        .eq("id", user.id)
        .single();

      // Visitors don't get the guide.
      if (profile?.role === "visitor") {
        router.replace("/");
        return;
      }

      let targetVentureId: string | null = null;
      let isReadOnly = false;

      if (profile?.role === "mentor") {
        if (!ventureParam) {
          setNotAuthorized(true);
          setLoading(false);
          return;
        }
        const { data: assignment } = await supabase
          .from("mentor_assignments")
          .select("id")
          .eq("mentor_id", user.id)
          .eq("venture_id", ventureParam)
          .maybeSingle();
        if (!assignment) {
          setNotAuthorized(true);
          setLoading(false);
          return;
        }
        targetVentureId = ventureParam;
        isReadOnly = true;
      } else if (profile?.role === "admin" && ventureParam) {
        targetVentureId = ventureParam;
      } else {
        targetVentureId = profile?.venture_id || null;
      }

      if (!targetVentureId) {
        setNoVenture(true);
        setLoading(false);
        return;
      }

      setVentureId(targetVentureId);
      setReadOnly(isReadOnly);

      const [{ data: chaptersData }, { data: entriesData }, { data: ventureData }] =
        await Promise.all([
          supabase
            .from("guide_chapters")
            .select("*")
            .order("chapter_number", { ascending: true }),
          supabase
            .from("venture_chapter_entries")
            .select("*")
            .eq("venture_id", targetVentureId),
          supabase
            .from("ventures")
            .select("name")
            .eq("id", targetVentureId)
            .maybeSingle(),
        ]);

      setChapters(chaptersData || []);
      setVentureName(ventureData?.name || null);

      const entriesMap: Record<string, VentureChapterEntry> = {};
      const draftsMap: Record<string, string> = {};
      (entriesData || []).forEach((e: VentureChapterEntry) => {
        entriesMap[e.chapter_id] = e;
        draftsMap[e.chapter_id] = e.content || "";
      });
      setEntries(entriesMap);
      setDrafts(draftsMap);
      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ventureParam]);

  const filledCount = chapters.filter(
    (ch) => entries[ch.id] && entries[ch.id].content.trim().length > 0
  ).length;

  const saveEntry = useCallback(
    async (chapterId: string, content: string) => {
      if (!ventureId) return;
      setSaving((prev) => ({ ...prev, [chapterId]: true }));

      const { data, error } = await supabase
        .from("venture_chapter_entries")
        .upsert(
          {
            venture_id: ventureId,
            chapter_id: chapterId,
            content,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "venture_id,chapter_id" }
        )
        .select()
        .single();

      setSaving((prev) => ({ ...prev, [chapterId]: false }));

      if (error) toast.error("שמירת הפרק נכשלה. נסו שוב.");

      if (!error && data) {
        const chapterTitle = chapters.find((c) => c.id === chapterId)?.title || "";

        // Fire-and-forget event tracking for chapter save
        fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "guide", description: `פרק "${chapterTitle}" עודכן` }) });

        logActivity(supabase, {
          ventureId,
          kind: "guide_updated",
          summary: chapterTitle
            ? `עדכן את הפרק "${chapterTitle}" במדריך`
            : "עדכן פרק במדריך",
          metadata: { chapter_id: chapterId, chapter_title: chapterTitle },
        });

        setEntries((prev) => {
          const updated = { ...prev, [chapterId]: data };

          // Check if all chapters are now filled
          const filledNow = chapters.filter(
            (ch) => updated[ch.id] && updated[ch.id].content.trim().length > 0
          ).length;

          if (filledNow === chapters.length && chapters.length > 0) {
            // All chapters completed — notify admins and venture members
            fetch("/api/notifications/broadcast", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                roles: ["admin"],
                type: "guide",
                title: "מיזם השלים את חוברת המיזם!",
                body: "",
                link: "/admin/candidates",
              }),
            });

            // Fire-and-forget event tracking for guide completion
            fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "guide_complete", description: "כל 13 פרקי המדריך הושלמו!" }) });

            // Notify all venture members
            if (ventureId) {
              supabase
                .from("profiles")
                .select("id")
                .eq("venture_id", ventureId)
                .then(({ data: members }) => {
                  if (members) {
                    members.forEach((member) => {
                      fetch("/api/notifications/create", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          targetUserId: member.id,
                          type: "guide",
                          title: "המדריך הושלם!",
                          body: "כל פרקי החוברת הושלמו",
                          link: "/guide",
                        }),
                      });
                    });
                  }
                });

              // Notify assigned mentor
              supabase
                .from("mentor_assignments")
                .select("mentor_id")
                .eq("venture_id", ventureId)
                .then(({ data: mentorAssignments }) => {
                  if (mentorAssignments) {
                    mentorAssignments.forEach((ma) => {
                      fetch("/api/notifications/create", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          targetUserId: ma.mentor_id,
                          type: "guide",
                          title: "מיזם השלים את חוברת המיזם!",
                          body: "",
                          link: "/",
                        }),
                      });
                    });
                  }
                });
            }
          }

          return updated;
        });
        setSaved((prev) => ({ ...prev, [chapterId]: true }));
        setTimeout(() => {
          setSaved((prev) => ({ ...prev, [chapterId]: false }));
        }, 2000);
      }
    },
    [ventureId, supabase, chapters]
  );

  const handleDraftChange = useCallback(
    (chapterId: string, content: string) => {
      setDrafts((prev) => ({ ...prev, [chapterId]: content }));
    },
    []
  );

  const handleSaveClick = useCallback(
    (chapterId: string) => {
      saveEntry(chapterId, drafts[chapterId] ?? "");
    },
    [drafts, saveEntry]
  );

  if (loading) {
    return <LoadingState />;
  }

  if (noVenture) {
    return (
      <Page>
        <PageHeader title="חוברת מיזם" />
        <EmptyState
          icon={BookOpen}
          title="אינך משויך/ת למיזם"
          description="פנו לצוות OfekTech כדי להצטרף למיזם"
        />
      </Page>
    );
  }

  if (notAuthorized) {
    return (
      <Page>
        <PageHeader title="חוברת מיזם" />
        <EmptyState
          icon={BookOpen}
          title="יש לבחור מיזם"
          description="גשו לפורטל המנטורים ובחרו מיזם כדי לצפות במדריך שלו"
        />
      </Page>
    );
  }

  const progressPercent =
    chapters.length > 0 ? (filledCount / chapters.length) * 100 : 0;

  return (
    <Page>
      <PageHeader
        title="חוברת מיזם"
        description={
          readOnly
            ? ventureName
              ? `חוברת המיזם של ${ventureName}. תצוגה בלבד.`
              : "תצוגה בלבד."
            : "מדריך משותף למיזם. כל חברי המיזם רואים ועורכים את אותו התוכן."
        }
        actions={ventureId && <GenerateDeckButton ventureId={ventureId} />}
      >
        {chapters.length > 0 && (
          <div className="flex items-center gap-4">
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={chapters.length}
              aria-valuenow={filledCount}
            >
              <div
                className="h-full rounded-full bg-brand transition-[width] duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="tabular shrink-0 text-sm text-muted-foreground">
              {filledCount} מתוך {chapters.length} פרקים הושלמו
            </span>
          </div>
        )}
      </PageHeader>

      {chapters.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="פרקי המדריך עדיין לא נוספו למערכת"
          description="כשצוות התוכנית יוסיף פרקים, הם יופיעו כאן."
        />
      ) : (
        <Rows>
          {chapters.map((chapter) => {
            const entry = entries[chapter.id];
            const isFilled = entry && entry.content.trim().length > 0;
            const isExpanded = expandedId === chapter.id;

            return (
              <div key={chapter.id}>
                <button
                  onClick={() =>
                    setExpandedId(isExpanded ? null : chapter.id)
                  }
                  aria-expanded={isExpanded}
                  className="-mx-3 flex w-[calc(100%+1.5rem)] items-center gap-4 rounded-xl px-3 py-4 text-start transition-colors hover:bg-muted"
                >
                  <span
                    className={cn(
                      "tabular w-7 shrink-0 font-display text-2xl leading-none font-bold",
                      isFilled ? "text-foreground" : "text-gray-400"
                    )}
                  >
                    {chapter.chapter_number}
                  </span>

                  <span className="min-w-0 flex-1 font-medium text-foreground">
                    {chapter.title}
                  </span>

                  {isFilled && (
                    <Badge variant="success">
                      <Check />
                      הושלם
                    </Badge>
                  )}

                  <ChevronDown
                    className={cn(
                      "size-5 shrink-0 text-gray-400 transition-transform duration-200",
                      isExpanded && "rotate-180"
                    )}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: "easeInOut" }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-5 pt-1 pb-6 sm:ps-11">
                        <p className="max-w-prose border-s-2 border-brand ps-4 text-sm leading-relaxed text-muted-foreground">
                          {chapter.content}
                        </p>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label htmlFor={`chapter-${chapter.id}`}>
                              התוכן של המיזם
                            </Label>
                            <div className="flex h-5 items-center">
                              {saved[chapter.id] && !saving[chapter.id] && (
                                <span className="inline-flex items-center gap-1 text-xs text-brand-ink">
                                  <Check className="size-3" />
                                  נשמר
                                </span>
                              )}
                            </div>
                          </div>
                          {readOnly ? (
                            <div
                              id={`chapter-${chapter.id}`}
                              className="min-h-16 rounded-2xl bg-well p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground"
                            >
                              {entry?.content?.trim() ? (
                                entry.content
                              ) : (
                                <span className="text-muted-foreground">
                                  טרם מולא על ידי המיזם
                                </span>
                              )}
                            </div>
                          ) : (() => {
                            const draftValue = drafts[chapter.id] ?? entry?.content ?? "";
                            const savedValue = entry?.content ?? "";
                            const dirty = draftValue !== savedValue;
                            return (
                              <div className="space-y-3">
                                <Textarea
                                  id={`chapter-${chapter.id}`}
                                  className="min-h-36 resize-y"
                                  placeholder="כתבו כאן את התוכן של המיזם עבור פרק זה..."
                                  value={draftValue}
                                  onChange={(e) =>
                                    handleDraftChange(chapter.id, e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (
                                      (e.metaKey || e.ctrlKey) &&
                                      e.key === "Enter" &&
                                      dirty
                                    ) {
                                      e.preventDefault();
                                      handleSaveClick(chapter.id);
                                    }
                                  }}
                                />
                                <div className="flex items-center justify-end gap-2">
                                  {dirty && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() =>
                                        handleDraftChange(chapter.id, savedValue)
                                      }
                                    >
                                      ביטול שינויים
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => handleSaveClick(chapter.id)}
                                    disabled={!dirty}
                                    loading={!!saving[chapter.id]}
                                  >
                                    שמירת הפרק
                                  </Button>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </Rows>
      )}
    </Page>
  );
}
