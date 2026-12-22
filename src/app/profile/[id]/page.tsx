import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { ProfileAvatar } from "@/components/profile-avatar";
import { Badge } from "@/components/ui/badge";
import { Page, PageHeader, Section, Rows, Row } from "@/components/ui/page";
import {
  Phone,
  Mail,
  Linkedin,
  Briefcase,
  GraduationCap,
  ExternalLink,
} from "lucide-react";

function roleLabel(role: string | null | undefined): string {
  switch (role) {
    case "candidate":
      return "יזם/ת";
    case "mentor":
      return "מנטור/ית";
    case "admin":
      return "מנהל/ת";
    case "visitor":
      return "מאזין/ת";
    default:
      return "";
  }
}

function roleBadgeVariant(
  role: string | null | undefined
): "ink" | "warning" | "secondary" | "success" {
  switch (role) {
    case "mentor":
      return "ink";
    case "admin":
      return "warning";
    case "visitor":
      return "secondary";
    case "candidate":
    default:
      return "success";
  }
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Send the user back to the editor for their own profile.
  if (user.id === id) redirect("/profile");

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, role, avatar_url, phone, motto, bio, linkedin_url, venture_role, company, expertise, cohort:cohorts(name), venture:ventures(name)"
    )
    .eq("id", id)
    .single();

  if (!profile) notFound();

  function pickName(rel: unknown): string | null {
    if (!rel) return null;
    if (Array.isArray(rel)) {
      const first = rel[0] as { name?: string } | undefined;
      return first?.name ?? null;
    }
    return (rel as { name?: string }).name ?? null;
  }
  const cohortName = pickName(profile.cohort);
  const ventureName = pickName(profile.venture);

  const fullName = profile.full_name?.trim() || profile.email || "משתמש";

  const contactClass =
    "inline-flex min-w-0 items-center gap-2 text-sm font-medium break-all text-foreground transition-colors hover:text-brand-ink";

  return (
    <Page>
      <PageHeader
        title={fullName}
        back={{ href: "/directory", label: "חזרה לאנשי המחזור" }}
        actions={
          <ProfileAvatar
            fullName={profile.full_name}
            email={profile.email}
            avatarUrl={profile.avatar_url}
            size={104}
          />
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {profile.role && (
            <Badge variant={roleBadgeVariant(profile.role)}>
              {roleLabel(profile.role)}
            </Badge>
          )}
          {ventureName && (
            <Badge variant="secondary">
              <Briefcase />
              {ventureName}
              {profile.venture_role ? ` · ${profile.venture_role}` : ""}
            </Badge>
          )}
          {cohortName && (
            <Badge variant="secondary">
              <GraduationCap />
              {cohortName}
            </Badge>
          )}
        </div>
        {profile.motto && (
          <p className="mt-4 max-w-prose border-s-2 border-brand ps-4 text-lg text-muted-foreground">
            {profile.motto}
          </p>
        )}
      </PageHeader>

      {profile.bio && (
        <Section title="קצת עליי">
          <p className="max-w-prose text-base leading-relaxed whitespace-pre-wrap text-foreground">
            {profile.bio}
          </p>
        </Section>
      )}

      {profile.role === "mentor" && (profile.company || profile.expertise) && (
        <Section title="רקע מקצועי">
          <Rows>
            {profile.company && (
              <Row className="justify-between gap-6">
                <span className="shrink-0 text-sm text-muted-foreground">
                  חברה / ארגון
                </span>
                <span className="text-end text-sm font-medium text-foreground">
                  {profile.company}
                </span>
              </Row>
            )}
            {profile.expertise && (
              <Row className="justify-between gap-6">
                <span className="shrink-0 text-sm text-muted-foreground">
                  תחום מומחיות
                </span>
                <span className="text-end text-sm font-medium text-foreground">
                  {profile.expertise}
                </span>
              </Row>
            )}
          </Rows>
        </Section>
      )}

      <Section title="יצירת קשר">
        {!profile.email && !profile.phone && !profile.linkedin_url ? (
          <p className="text-sm text-muted-foreground">אין פרטי קשר זמינים</p>
        ) : (
          <Rows>
            {profile.email && (
              <Row>
                <a href={`mailto:${profile.email}`} dir="ltr" className={contactClass}>
                  <Mail className="size-4 shrink-0 text-gray-400" />
                  {profile.email}
                </a>
              </Row>
            )}
            {profile.phone && (
              <Row>
                <a
                  href={`tel:${profile.phone.replace(/[^0-9+]/g, "")}`}
                  dir="ltr"
                  className={contactClass}
                >
                  <Phone className="size-4 shrink-0 text-gray-400" />
                  {profile.phone}
                </a>
              </Row>
            )}
            {profile.linkedin_url && (
              <Row>
                <a
                  href={
                    profile.linkedin_url.startsWith("http")
                      ? profile.linkedin_url
                      : `https://${profile.linkedin_url}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  dir="ltr"
                  className={contactClass}
                >
                  <Linkedin className="size-4 shrink-0 text-gray-400" />
                  {profile.linkedin_url}
                  <ExternalLink className="size-3 shrink-0 text-gray-400" />
                </a>
              </Row>
            )}
          </Rows>
        )}
      </Section>
    </Page>
  );
}
