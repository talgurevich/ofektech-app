"use client";

import { createClient } from "@/lib/supabase/client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Lecture } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { toast } from "sonner";
import { Page, PageHeader, EmptyState } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormSkeleton } from "@/components/skeletons";

export default function LectureFeedbackPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = createClient();
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("lectures")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (!data) {
        setNotFound(true);
        return;
      }
      setLecture(data);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: existing } = await supabase
          .from("lecture_feedback")
          .select("content")
          .eq("lecture_id", id)
          .eq("candidate_id", user.id)
          .single();
        if (existing) setContent(existing.content);
      }
    }
    load();
  }, [id, supabase]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error: err } = await supabase.from("lecture_feedback").upsert(
      {
        lecture_id: id,
        candidate_id: user.id,
        content,
      },
      { onConflict: "lecture_id,candidate_id" }
    );

    if (err) {
      setError("שגיאה בשמירה");
      toast.error("המשוב לא נשמר. נסו שוב.");
      fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "error", description: "שגיאה בשמירת משוב הרצאה" }) });
      setLoading(false);
      return;
    }

    fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "lecture_feedback", description: "משוב הרצאה הוגש" }) });

    // Email admin
    fetch("/api/email-notify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "candidate_feedback" }) });

    toast.success("המשוב נשלח, תודה");
    router.push("/");
    router.refresh();
  }

  if (notFound) {
    return (
      <Page width="narrow">
        <EmptyState
          title="ההרצאה לא נמצאה"
          description="ייתכן שההרצאה שייכת למחזור אחר או שהיא הוסרה."
          action={
            <Link href="/lectures" className={buttonVariants({ variant: "outline" })}>
              חזרה לסילבוס
            </Link>
          }
        />
      </Page>
    );
  }

  if (!lecture) {
    return (
      <Page width="narrow">
        <FormSkeleton bare />
      </Page>
    );
  }

  return (
    <Page width="narrow">
      <PageHeader
        title="משוב על הרצאה"
        description={`${lecture.title}, ${formatDate(lecture.scheduled_date)}`}
        back={{ href: "/lectures", label: "סילבוס" }}
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="lecture-feedback">מה חשבת על ההרצאה?</Label>
          <Textarea
            id="lecture-feedback"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={6}
            required
            aria-invalid={error ? true : undefined}
            placeholder="שתף/י את המחשבות שלך..."
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <Button type="submit" variant="brand" size="lg" loading={loading}>
          שליחת משוב
        </Button>
      </form>
    </Page>
  );
}
