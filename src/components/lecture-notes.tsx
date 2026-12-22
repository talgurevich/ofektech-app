"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Check } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

interface Props {
  lectureId: string;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export function LectureNotes({ lectureId }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string>("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }
      setUserId(user.id);
      const { data } = await supabase
        .from("lecture_notes")
        .select("content")
        .eq("user_id", user.id)
        .eq("lecture_id", lectureId)
        .maybeSingle();
      if (cancelled) return;
      const initial = (data?.content as string) || "";
      setContent(initial);
      lastSavedRef.current = initial;
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, lectureId]);

  function scheduleSave(next: string) {
    if (!userId) return;
    if (next === lastSavedRef.current) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSaveState("saving");
    debounceRef.current = setTimeout(async () => {
      const { error } = await supabase.from("lecture_notes").upsert(
        {
          user_id: userId,
          lecture_id: lectureId,
          content: next,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,lecture_id" }
      );
      if (error) {
        setSaveState("error");
      } else {
        lastSavedRef.current = next;
        setSaveState("saved");
        setTimeout(() => setSaveState((s) => (s === "saved" ? "idle" : s)), 1200);
      }
    }, 800);
  }

  if (loading) {
    return (
      <div role="status" aria-label="טוען">
        <Skeleton className="h-28 rounded-xl" />
      </div>
    );
  }

  if (!userId) return null;

  return (
    <div className="space-y-1.5">
      <Textarea
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          scheduleSave(e.target.value);
        }}
        rows={5}
        placeholder="ההערות הפרטיות שלך מההרצאה..."
        aria-label="הערות פרטיות מההרצאה"
        className="resize-y bg-background"
      />
      <div className="flex h-4 items-center justify-end gap-1 text-xs" aria-live="polite">
        {saveState === "saving" && (
          <span className="text-muted-foreground">שומר...</span>
        )}
        {saveState === "saved" && (
          <>
            <Check className="size-3 text-brand-ink" />
            <span className="text-brand-ink">נשמר</span>
          </>
        )}
        {saveState === "error" && (
          <span className="text-destructive">שגיאה בשמירה</span>
        )}
      </div>
    </div>
  );
}
