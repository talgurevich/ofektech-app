import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ProfileAvatar } from "@/components/profile-avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Page, PageHeader, Section, Rows, Row, EmptyState } from "@/components/ui/page";
import { Linkedin, Mail, Phone, Users } from "lucide-react";

type Role = "candidate" | "mentor" | "admin" | "visitor";

interface DirectoryMember {
  id: string;
  full_name: string | null;
  email: string | null;
  role: Role | null;
  avatar_url: string | null;
  phone: string | null;
  linkedin_url: string | null;
  motto: string | null;
  bio: string | null;
  venture_role: string | null;
  company: string | null;
  expertise: string | null;
  cohort_id: string | null;
  venture: { id: string; name: string } | { id: string; name: string }[] | null;
  cohort: { id: string; name: string } | { id: string; name: string }[] | null;
}

function pickRel<T>(rel: T | T[] | null | undefined): T | null {
  if (!rel) return null;
  if (Array.isArray(rel)) return (rel[0] as T) ?? null;
  return rel;
}

function roleLabel(role: Role | null): string {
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
  role: Role | null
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

export default async function DirectoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await supabase
    .from("profiles")
    .select("id, role, cohort_id, venture_id")
    .eq("id", user.id)
    .single();

  if (!me) redirect("/login");

  const myRole = me.role as Role;

  if (myRole === "admin") redirect("/admin/users");
  if (myRole === "visitor") redirect("/");

  // Determine cohort scope.
  const cohortIds = new Set<string>();
  if (myRole === "candidate" && me.cohort_id) {
    cohortIds.add(me.cohort_id);
  }
  if (myRole === "mentor") {
    const { data: assignments } = await supabase
      .from("mentor_assignments")
      .select("venture:ventures(cohort_id)")
      .eq("mentor_id", user.id);
    for (const a of assignments ?? []) {
      const v = pickRel(a.venture as unknown as { cohort_id: string | null });
      if (v?.cohort_id) cohortIds.add(v.cohort_id);
    }
  }

  const cohortIdList = Array.from(cohortIds);

  // Collect members:
  // - Candidates: scoped to the viewer's cohort(s).
  // - Mentors: ALL mentors in the program, since mentors are a
  //   community-wide resource (not strictly cohort-bound).
  const memberFields =
    "id, full_name, email, role, avatar_url, phone, linkedin_url, motto, bio, venture_role, company, expertise, cohort_id, venture:ventures(id, name), cohort:cohorts(id, name)";

  let candidates: DirectoryMember[] = [];
  if (cohortIdList.length > 0) {
    const { data: candidateRows } = await supabase
      .from("profiles")
      .select(memberFields)
      .eq("role", "candidate")
      .in("cohort_id", cohortIdList)
      .order("full_name", { ascending: true });
    candidates = (candidateRows ?? []) as DirectoryMember[];
  }

  const { data: mentorRows } = await supabase
    .from("profiles")
    .select(memberFields)
    .eq("role", "mentor")
    .order("full_name", { ascending: true });
  let mentors: DirectoryMember[] = (mentorRows ?? []) as DirectoryMember[];

  // Hide the viewer from their own directory.
  candidates = candidates.filter((m) => m.id !== user.id);
  mentors = mentors.filter((m) => m.id !== user.id);

  // Group candidates by cohort name when more than one cohort is in scope.
  const candidatesByCohort = new Map<string, DirectoryMember[]>();
  for (const c of candidates) {
    const name = pickRel(c.cohort)?.name ?? "ללא מחזור";
    if (!candidatesByCohort.has(name)) candidatesByCohort.set(name, []);
    candidatesByCohort.get(name)!.push(c);
  }

  const totalCount = candidates.length + mentors.length;
  const showCohortHeadings = candidatesByCohort.size > 1;

  return (
    <Page width="wide">
      <PageHeader
        title="אנשי המחזור"
        description={`רשימת חברי המחזור ופרטי קשר, ${totalCount} אנשים`}
        back={{ href: "/profile", label: "חזרה לפרופיל" }}
      />

      {totalCount === 0 && (
        <EmptyState
          icon={Users}
          title="עדיין אין חברים אחרים במחזור שלך"
          description="כשיצטרפו יזמים ומנטורים נוספים, פרטי הקשר שלהם יופיעו כאן."
        />
      )}

      {candidates.length > 0 && (
        <Section title="יזמים" description={`${candidates.length} יזמים`}>
          <div className="space-y-8">
            {Array.from(candidatesByCohort.entries()).map(([cohortName, members]) => (
              <div key={cohortName}>
                {showCohortHeadings && (
                  <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                    {cohortName}
                  </h3>
                )}
                <Rows>
                  {members.map((m) => (
                    <MemberRow key={m.id} member={m} tone="green" />
                  ))}
                </Rows>
              </div>
            ))}
          </div>
        </Section>
      )}

      {mentors.length > 0 && (
        <Section
          title="מנטורים"
          description={`${mentors.length} מנטורים. כל המנטורים בתוכנית, מתוך הפרופילים שלהם.`}
        >
          <Rows>
            {mentors.map((m) => (
              <MemberRow key={m.id} member={m} tone="navy" />
            ))}
          </Rows>
        </Section>
      )}
    </Page>
  );
}

function MemberRow({
  member,
  tone,
}: {
  member: DirectoryMember;
  tone: "green" | "navy";
}) {
  const venture = pickRel(member.venture);
  const fullName = member.full_name?.trim() || member.email || "משתמש";
  const subtitle =
    member.role === "mentor"
      ? [member.company, member.expertise].filter(Boolean).join(" · ")
      : venture
        ? `${venture.name}${member.venture_role ? ` · ${member.venture_role}` : ""}`
        : "";
  const blurb =
    member.role === "mentor"
      ? member.bio?.trim() || member.motto?.trim() || ""
      : "";

  const phoneHref = member.phone
    ? `tel:${member.phone.replace(/[^0-9+]/g, "")}`
    : null;
  const linkedinHref = member.linkedin_url
    ? member.linkedin_url.startsWith("http")
      ? member.linkedin_url
      : `https://${member.linkedin_url}`
    : null;

  const contactClass = buttonVariants({ variant: "ghost", size: "icon-sm" });

  return (
    <Row className="flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-4">
      <Link
        href={`/profile/${member.id}`}
        className="group flex min-w-0 flex-1 items-center gap-3"
      >
        <ProfileAvatar
          fullName={member.full_name}
          email={member.email}
          avatarUrl={member.avatar_url}
          size={40}
          tone={tone}
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-foreground group-hover:underline">
              {fullName}
            </p>
            {member.role && (
              <Badge variant={roleBadgeVariant(member.role)}>
                {roleLabel(member.role)}
              </Badge>
            )}
          </div>
          {subtitle && (
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              {subtitle}
            </p>
          )}
          {blurb && (
            <p className="mt-1 line-clamp-2 max-w-prose text-sm leading-relaxed text-muted-foreground">
              {blurb}
            </p>
          )}
        </div>
      </Link>

      {(member.email || phoneHref || linkedinHref) && (
        <div className="flex shrink-0 items-center gap-1 ps-[3.25rem] sm:ps-0">
          {member.email && (
            <a
              href={`mailto:${member.email}`}
              title={member.email}
              aria-label={`מייל אל ${fullName}`}
              className={contactClass}
            >
              <Mail />
            </a>
          )}
          {phoneHref && (
            <a
              href={phoneHref}
              title={member.phone ?? ""}
              aria-label={`טלפון אל ${fullName}`}
              className={contactClass}
            >
              <Phone />
            </a>
          )}
          {linkedinHref && (
            <a
              href={linkedinHref}
              target="_blank"
              rel="noreferrer"
              title="LinkedIn"
              aria-label={`LinkedIn של ${fullName}`}
              className={contactClass}
            >
              <Linkedin />
            </a>
          )}
        </div>
      )}
    </Row>
  );
}
