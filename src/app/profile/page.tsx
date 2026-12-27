"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Page, PageHeader, Section, Rows, EmptyState } from "@/components/ui/page";
import { FormSkeleton } from "@/components/skeletons";
import { toast } from "sonner";
import {
  Camera,
  Check,
  Sparkles,
  ArrowLeft,
  Users,
  MessageSquare,
  ClipboardCheck,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { UserRole } from "@/lib/types";
import { logActivity } from "@/lib/activity";
import { isEndingCheckinPending } from "@/components/ending-checkin-prompt";

interface ProfileData {
  phone: string;
  motto: string;
  linkedin_url: string;
  bio: string;
  venture_role: string;
  company: string;
  expertise: string;
  avatar_url: string;
}

interface SubmittedFeedbackItem {
  session_id: string;
  session_date: string;
  venture_name: string;
  submitted_at: string;
  kind: "feedback" | "summary";
  preview: string;
  ratings: {
    focus: number | null;
    progress: number | null;
    preparedness: number | null;
    initiative: number | null;
    followthrough: number | null;
  } | null;
}

const emptyProfile: ProfileData = {
  phone: "",
  motto: "",
  linkedin_url: "",
  bio: "",
  venture_role: "",
  company: "",
  expertise: "",
  avatar_url: "",
};

export default function ProfilePage() {
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<ProfileData>(emptyProfile);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [openingCheckinDone, setOpeningCheckinDone] = useState(true);
  const [endingCheckinPending, setEndingCheckinPending] = useState(false);
  const [ventureId, setVentureId] = useState<string | null>(null);
  const [submittedFeedback, setSubmittedFeedback] = useState<SubmittedFeedbackItem[]>([]);
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);
  const activityTimer = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);
      setEmail(user.email || "");

      const { data } = await supabase
        .from("profiles")
        .select(
          "role, full_name, email, venture_id, phone, motto, linkedin_url, bio, venture_role, company, expertise, avatar_url"
        )
        .eq("id", user.id)
        .single();

      if (data) {
        setRole(data.role as UserRole);
        setFullName(data.full_name || "");
        // The profile's email is the one other members see in the directory.
        if (data.email) setEmail(data.email);
        setVentureId(data.venture_id || null);
        setProfile({
          phone: data.phone || "",
          motto: data.motto || "",
          linkedin_url: data.linkedin_url || "",
          bio: data.bio || "",
          venture_role: data.venture_role || "",
          company: data.company || "",
          expertise: data.expertise || "",
          avatar_url: data.avatar_url || "",
        });
      }

      // Candidates: check if opening check-in was submitted
      if (data?.role === "candidate") {
        const { data: checkin } = await supabase
          .from("checkins")
          .select("id")
          .eq("candidate_id", user.id)
          .eq("type", "opening")
          .limit(1)
          .maybeSingle();
        setOpeningCheckinDone(!!checkin);
        setEndingCheckinPending(await isEndingCheckinPending(supabase));
      }

      // Submissions: meeting summaries (candidates) + session feedback (mentors)
      const items: SubmittedFeedbackItem[] = [];

      const { data: summaryRows } = await supabase
        .from("mentor_sessions")
        .select(
          "id, session_date, meeting_summary, summary_submitted_at, venture:ventures(name)"
        )
        .eq("summary_submitted_by", user.id)
        .not("meeting_summary", "is", null)
        .neq("meeting_summary", "")
        .order("summary_submitted_at", { ascending: false });

      for (const row of (summaryRows || []) as Array<{
        id: string;
        session_date: string;
        meeting_summary: string | null;
        summary_submitted_at: string | null;
        venture: { name: string } | { name: string }[] | null;
      }>) {
        const text = (row.meeting_summary || "").trim();
        if (!text) continue;
        const ventureObj = Array.isArray(row.venture) ? row.venture[0] : row.venture;
        items.push({
          session_id: row.id,
          session_date: row.session_date,
          venture_name: ventureObj?.name || "מיזם",
          submitted_at: row.summary_submitted_at || row.session_date,
          kind: "summary",
          preview: text.length > 200 ? text.slice(0, 200) + "…" : text,
          ratings: null,
        });
      }

      const { data: feedbackRows } = await supabase
        .from("session_feedback")
        .select(
          "session_id, content, submitted_at, rating_focus, rating_progress, rating_preparedness, rating_initiative, rating_followthrough, session:mentor_sessions(session_date, venture:ventures(name))"
        )
        .eq("submitted_by", user.id)
        .order("submitted_at", { ascending: false });

      for (const row of (feedbackRows || []) as Array<{
        session_id: string;
        content: string | null;
        submitted_at: string;
        rating_focus: number | null;
        rating_progress: number | null;
        rating_preparedness: number | null;
        rating_initiative: number | null;
        rating_followthrough: number | null;
        session:
          | { session_date: string; venture: { name: string } | { name: string }[] | null }
          | { session_date: string; venture: { name: string } | { name: string }[] | null }[]
          | null;
      }>) {
        const sessionObj = Array.isArray(row.session) ? row.session[0] : row.session;
        const ventureObj = sessionObj
          ? Array.isArray(sessionObj.venture)
            ? sessionObj.venture[0]
            : sessionObj.venture
          : null;
        const text = (row.content || "").trim();
        items.push({
          session_id: row.session_id,
          session_date: sessionObj?.session_date || row.submitted_at,
          venture_name: ventureObj?.name || "מיזם",
          submitted_at: row.submitted_at,
          kind: "feedback",
          preview: text.length > 200 ? text.slice(0, 200) + "…" : text,
          ratings: {
            focus: row.rating_focus,
            progress: row.rating_progress,
            preparedness: row.rating_preparedness,
            initiative: row.rating_initiative,
            followthrough: row.rating_followthrough,
          },
        });
      }

      items.sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
      setSubmittedFeedback(items);

      setLoading(false);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveProfile = useCallback(
    async (data: Partial<ProfileData>) => {
      if (!userId) return;
      setSaving(true);
      setSaved(false);

      await supabase.from("profiles").update(data).eq("id", userId);

      setSaving(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);

      if (ventureId) {
        // 60-second debounce: a typical profile-editing session produces
        // a single "profile_updated" event, not one per field.
        if (activityTimer.current) clearTimeout(activityTimer.current);
        activityTimer.current = setTimeout(() => {
          logActivity(supabase, {
            ventureId,
            kind: "profile_updated",
            summary: "עדכן פרטי פרופיל",
          });
        }, 60000);
      }
    },
    [userId, supabase, ventureId]
  );

  const handleChange = useCallback(
    (field: keyof ProfileData, value: string) => {
      setProfile((prev) => ({ ...prev, [field]: value }));
      setSaved(false);

      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        saveProfile({ [field]: value });
      }, 1000);
    },
    [saveProfile]
  );

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error("הקובץ גדול מדי. גודל מקסימלי: 2MB");
      return;
    }

    setUploading(true);
    const ext = file.name.split(".").pop() || "jpg";
    const filePath = `${userId}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      toast.error("העלאת התמונה נכשלה. נסו שוב.");
      setUploading(false);
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("avatars").getPublicUrl(filePath);

    // Add cache-busting param
    const avatarUrl = `${publicUrl}?t=${Date.now()}`;

    setProfile((prev) => ({ ...prev, avatar_url: avatarUrl }));
    await saveProfile({ avatar_url: avatarUrl });
    setUploading(false);
  };

  const initials = fullName
    ? fullName.charAt(0).toUpperCase()
    : "?";

  if (loading) {
    return <FormSkeleton fields={6} />;
  }

  const ratingChips = (r: NonNullable<SubmittedFeedbackItem["ratings"]>) =>
    [
      ["מיקוד", r.focus],
      ["התקדמות", r.progress],
      ["מוכנות", r.preparedness],
      ["יוזמה", r.initiative],
      ["יישום", r.followthrough],
    ].filter(([, v]) => v) as [string, number][];

  return (
    <Page width="narrow">
      <PageHeader
        title="הפרופיל שלי"
        description="השינויים נשמרים אוטומטית."
        actions={
          <span
            role="status"
            className="inline-flex h-6 items-center gap-1.5 text-sm text-muted-foreground"
          >
            {saving && (
              <>
                <span className="size-3 animate-spin rounded-full border-2 border-current border-e-transparent" />
                שומר...
              </>
            )}
            {saved && !saving && (
              <span className="inline-flex items-center gap-1 text-brand-ink">
                <Check className="size-4" />
                נשמר
              </span>
            )}
          </span>
        }
      />

      {/* Identity */}
      <div className="flex items-center gap-5">
        <div className="relative shrink-0">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={fullName}
              className="size-24 rounded-full object-cover"
            />
          ) : (
            <div className="flex size-24 items-center justify-center rounded-full bg-brand/12">
              <span className="text-3xl font-semibold text-brand-ink">
                {initials}
              </span>
            </div>
          )}
          <Button
            type="button"
            size="icon-sm"
            onClick={() => fileInputRef.current?.click()}
            loading={uploading}
            aria-label="החלפת תמונת פרופיל"
            title="החלפת תמונת פרופיל"
            className="absolute end-0 bottom-0 ring-2 ring-background"
          >
            {!uploading && <Camera />}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarUpload}
          />
        </div>
        <div className="min-w-0">
          <p className="text-xl leading-tight font-semibold text-foreground">
            {fullName}
          </p>
          {email && (
            <p
              className="mt-1 truncate text-end text-sm text-muted-foreground"
              dir="ltr"
            >
              {email}
            </p>
          )}
          <p className="mt-1 text-sm text-muted-foreground">
            תמונה עד 2MB
          </p>
        </div>
      </div>

      {/* Opening check-in: candidates only */}
      {role === "candidate" && !openingCheckinDone && (
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-well px-5 py-4">
          <Sparkles className="size-6 shrink-0 text-ink" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">צ׳ק-אין פתיחה</p>
            <p className="text-sm text-muted-foreground">
              ספרו לנו על המיזם, הציפיות והיעדים שלכם
            </p>
          </div>
          <Link href="/checkin/opening" className={buttonVariants()}>
            למלא את הצ׳ק-אין
            <ArrowLeft className="size-4" />
          </Link>
        </div>
      )}

      {role === "candidate" && endingCheckinPending && (
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-brand/12 px-5 py-4">
          <ClipboardCheck className="size-6 shrink-0 text-brand-ink" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground">שאלון סיכום</p>
            <p className="text-sm text-muted-foreground">
              איפה המיזם עומד היום: מוצר, לקוחות, פיילוט והצעת הערך
            </p>
          </div>
          <Link href="/checkin/ending" className={buttonVariants()}>
            למלא את השאלון
            <ArrowLeft className="size-4" />
          </Link>
        </div>
      )}

      <Section title="פרטים אישיים" className="mt-12">
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="phone">טלפון</Label>
            <Input
              id="phone"
              dir="ltr"
              placeholder="050-000-0000"
              value={profile.phone}
              onChange={(e) => handleChange("phone", e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="motto">משפט השראה</Label>
            <Input
              id="motto"
              placeholder="משפט השראה..."
              value={profile.motto}
              onChange={(e) => handleChange("motto", e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="linkedin">LinkedIn</Label>
            <Input
              id="linkedin"
              dir="ltr"
              placeholder="https://linkedin.com/in/..."
              value={profile.linkedin_url}
              onChange={(e) => handleChange("linkedin_url", e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">ביו</Label>
            <Textarea
              id="bio"
              rows={3}
              placeholder="ספרו על עצמכם..."
              value={profile.bio}
              onChange={(e) => handleChange("bio", e.target.value)}
              className="resize-none"
            />
          </div>
        </div>
      </Section>

      {role === "candidate" && (
        <Section title="פרטי מיזם">
          <div className="space-y-2">
            <Label htmlFor="venture_role">תפקיד במיזם</Label>
            <Input
              id="venture_role"
              placeholder="CEO, CTO, מייסד/ת..."
              value={profile.venture_role}
              onChange={(e) => handleChange("venture_role", e.target.value)}
            />
          </div>
        </Section>
      )}

      {role === "mentor" && (
        <Section title="פרטים מקצועיים">
          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="company">חברה / ארגון</Label>
              <Input
                id="company"
                placeholder="שם החברה / ארגון"
                value={profile.company}
                onChange={(e) => handleChange("company", e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="expertise">תחום מומחיות</Label>
              <Input
                id="expertise"
                placeholder="תחום מומחיות"
                value={profile.expertise}
                onChange={(e) => handleChange("expertise", e.target.value)}
              />
            </div>
          </div>
        </Section>
      )}

      {/* Submitted meeting feedback / summaries */}
      {(role === "candidate" || role === "mentor") && (
        <Section
          id="submitted-feedback"
          title="המשובים שלי"
          className="scroll-mt-4"
        >
          {submittedFeedback.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title={
                role === "mentor"
                  ? "עדיין לא שלחת משוב על פגישה"
                  : "עדיין לא שלחת סיכום פגישה"
              }
              description="משובים וסיכומים שתשלחו אחרי פגישות יופיעו כאן."
            />
          ) : (
            <Rows>
              {submittedFeedback.map((item) => {
                const chips = item.ratings ? ratingChips(item.ratings) : [];
                return (
                  <Link
                    key={`${item.kind}-${item.session_id}`}
                    href={`/sessions/${item.session_id}/feedback`}
                    className="-mx-3 block rounded-xl px-3 py-4 transition-colors hover:bg-muted"
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-foreground">
                        {item.venture_name}
                      </span>
                      <Badge variant={item.kind === "feedback" ? "success" : "ink"}>
                        {item.kind === "feedback" ? "משוב" : "סיכום"}
                      </Badge>
                      <span className="tabular ms-auto shrink-0 text-sm text-muted-foreground">
                        {formatDate(item.session_date)}
                      </span>
                    </div>
                    {chips.length > 0 && (
                      <p className="tabular mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {chips.map(([label, v]) => (
                          <span key={label}>
                            {label} {v}/5
                          </span>
                        ))}
                      </p>
                    )}
                    {item.preview ? (
                      <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                        {item.preview}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs text-gray-400">ללא טקסט</p>
                    )}
                  </Link>
                );
              })}
            </Rows>
          )}
        </Section>
      )}

      {/* Cohort directory: the cohort's entrepreneurs */}
      {(role === "candidate" || role === "mentor") && (
        <Section title="אנשי המחזור">
          <Rows>
            <Link
              href="/directory"
              className="-mx-3 flex items-center gap-4 rounded-xl px-3 py-3.5 transition-colors hover:bg-muted"
            >
              <Users className="size-5 shrink-0 text-gray-400" />
              <span className="min-w-0 flex-1 text-sm text-foreground">
                רשימת יזמי המחזור ופרטי קשר
              </span>
              <ArrowLeft className="size-4 shrink-0 text-gray-400" />
            </Link>
          </Rows>
        </Section>
      )}
    </Page>
  );
}
