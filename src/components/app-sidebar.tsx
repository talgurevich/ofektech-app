"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardCheck,
  BookOpen,
  ListTodo,
  Users,
  Mic2,
  MessageSquare,
  BarChart3,
  LogOut,
  UserCheck,
  GraduationCap,
  Briefcase,
  UserCircle,
  Table2,
  Library,
  Star,
  Trophy,
  Ellipsis,
  type LucideIcon,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarInset,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { Footer } from "@/components/footer";
import { NotificationBell } from "@/components/notification-bell";
import { ProfileCompletionPrompt } from "@/components/profile-completion-prompt";
import { EndingCheckinPrompt } from "@/components/ending-checkin-prompt";
import { APP_VERSION } from "@/lib/version";

type UserRole = "candidate" | "mentor" | "admin" | "visitor";

interface AppSidebarProps {
  role: UserRole;
  fullName?: string;
  avatarUrl?: string | null;
  /** Demo Day judging results are owner-only; see lib/demo-day-access.ts. */
  showDemoDayResults?: boolean;
  children: React.ReactNode;
}

type NavLink = { href: string; label: string; icon: LucideIcon };
type NavGroup = { label?: string; links: NavLink[] };

const profileLink: NavLink = {
  href: "/profile",
  label: "הפרופיל שלי",
  icon: UserCircle,
};

const candidateGroups: NavGroup[] = [
  {
    links: [
      { href: "/", label: "הפורטל שלי", icon: LayoutDashboard },
      { href: "/lectures", label: "סילבוס", icon: Mic2 },
      { href: "/guide", label: "חוברת מיזם", icon: BookOpen },
      { href: "/workbook", label: "טבלת עבודה", icon: Table2 },
    ],
  },
  {
    label: "המחזור",
    links: [
      { href: "/directory", label: "אנשי המחזור", icon: Users },
      { href: "/bibliography", label: "ביבליוגרפיה", icon: Library },
      { href: "/pre-demo-feedback", label: "משוב פרה-דמו", icon: Star },
    ],
  },
];

const mentorGroups: NavGroup[] = [
  {
    links: [
      { href: "/", label: "החניכים שלי", icon: LayoutDashboard },
      { href: "/lectures", label: "סילבוס", icon: Mic2 },
      { href: "/directory", label: "אנשי המחזור", icon: Users },
      { href: "/bibliography", label: "ביבליוגרפיה", icon: Library },
      { href: "/pre-demo-feedback", label: "משוב פרה-דמו", icon: Star },
    ],
  },
];

const visitorGroups: NavGroup[] = [
  {
    links: [
      { href: "/", label: "הרצאות", icon: Mic2 },
      { href: "/bibliography", label: "ביבליוגרפיה", icon: Library },
    ],
  },
];

const demoDayResultsLink: NavLink = {
  href: "/admin/demo-day-judges",
  label: "תוצאות שיפוט Demo Day",
  icon: Trophy,
};

// Only the owner sees the Demo Day link. The page itself redirects other
// admins, so this is presentation, not the access control.
function adminGroups(showDemoDayResults: boolean): NavGroup[] {
  return [
    {
      links: [{ href: "/admin", label: "סקירה", icon: BarChart3 }],
    },
    {
      label: "אנשים ומיזמים",
      links: [
        { href: "/admin/cohorts", label: "מחזורים", icon: GraduationCap },
        { href: "/admin/users", label: "משתמשים", icon: Users },
        { href: "/admin/candidates", label: "חניכים", icon: UserCircle },
        { href: "/admin/ventures", label: "מיזמים", icon: Briefcase },
        { href: "/admin/assignments", label: "שיבוצים", icon: UserCheck },
      ],
    },
    {
      label: "תוכן התוכנית",
      links: [
        { href: "/admin/lectures", label: "הרצאות", icon: Mic2 },
        { href: "/admin/bibliography", label: "ביבליוגרפיה", icon: Library },
        { href: "/admin/tasks", label: "משימות למיזמים", icon: ListTodo },
        { href: "/admin/tasks-review", label: "ביקורות משימות", icon: ClipboardCheck },
      ],
    },
    {
      label: "משובים ושאלונים",
      links: [
        { href: "/admin/feedback", label: "משובים", icon: MessageSquare },
        { href: "/admin/pre-demo-feedback", label: "משוב טרום־הדגמה", icon: Star },
        { href: "/admin/checkins", label: "שאלוני פתיחה", icon: ClipboardCheck },
        { href: "/admin/ending-checkins", label: "שאלוני סיכום", icon: ClipboardCheck },
        ...(showDemoDayResults ? [demoDayResultsLink] : []),
      ],
    },
  ];
}

function getGroups(role: UserRole, showDemoDayResults = false): NavGroup[] {
  switch (role) {
    case "candidate":
      return candidateGroups;
    case "mentor":
      return mentorGroups;
    case "visitor":
      return visitorGroups;
    case "admin":
      return adminGroups(showDemoDayResults);
  }
}

function getRoleLabel(role: UserRole) {
  switch (role) {
    case "candidate":
      return "יזם/ת";
    case "mentor":
      return "מנטור/ית";
    case "visitor":
      return "מאזין/ת";
    case "admin":
      return "מנהל/ת";
  }
}

function isActivePath(pathname: string, href: string) {
  if (href === "/" || href === "/admin") return pathname === href;
  return pathname === href || pathname.startsWith(href + "/");
}

/**
 * Rendered inside a <Link>: the moment a link is clicked, its icon gives way to
 * a spinner until the next screen starts to render. This is what tells the user
 * the tap registered.
 */
function NavIcon({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  const { pending } = useLinkStatus();
  if (pending) {
    return (
      <span
        aria-hidden
        className={cn(
          "inline-block shrink-0 animate-spin rounded-full border-2 border-brand-strong border-e-transparent",
          className
        )}
      />
    );
  }
  return <Icon className={className} />;
}

function SidebarNav({ groups }: { groups: NavGroup[] }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <>
      {groups.map((group, i) => (
        <SidebarGroup key={group.label ?? i} className="px-3 py-1.5">
          {group.label && (
            <SidebarGroupLabel className="h-7 px-3 text-xs font-medium text-gray-400">
              {group.label}
            </SidebarGroupLabel>
          )}
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {group.links.map((link) => {
                const active = isActivePath(pathname, link.href);
                return (
                  <SidebarMenuItem key={link.href}>
                    <SidebarMenuButton
                      isActive={active}
                      render={
                        <Link
                          href={link.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setOpenMobile(false)}
                        />
                      }
                      className={cn(
                        "relative h-10 gap-3 rounded-xl px-3 text-start text-[0.9375rem] text-sidebar-foreground transition-colors",
                        active &&
                          "bg-white font-semibold text-ink shadow-[0_1px_2px_rgb(26_39_68/0.08)] hover:bg-white data-active:bg-white data-active:font-semibold before:absolute before:inset-y-2.5 before:start-0 before:w-[3px] before:rounded-full before:bg-brand"
                      )}
                    >
                      <NavIcon
                        icon={link.icon}
                        className={cn("size-[1.125rem]", active ? "text-ink" : "text-gray-500")}
                      />
                      <span>{link.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}

/** Thumb-reach navigation on phones: the four main screens plus the full menu. */
function MobileTabBar({ links }: { links: NavLink[] }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <nav
      aria-label="ניווט ראשי"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {links.map((link) => {
        const active = isActivePath(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex min-w-0 flex-1 flex-col items-center gap-1 px-1 pt-2.5 pb-2 text-[0.6875rem] transition-colors",
              active ? "font-semibold text-ink" : "text-gray-500"
            )}
          >
            {active && (
              <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-brand" />
            )}
            <NavIcon icon={link.icon} className="size-5" />
            <span className="max-w-full truncate">{link.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => setOpenMobile(true)}
        className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1 pt-2.5 pb-2 text-[0.6875rem] text-gray-500"
      >
        <Ellipsis className="size-5" />
        <span>עוד</span>
      </button>
    </nav>
  );
}

function UserBlock({
  fullName,
  avatarUrl,
  role,
}: {
  fullName?: string;
  avatarUrl?: string | null;
  role: UserRole;
}) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const active = isActivePath(pathname, profileLink.href);

  return (
    <div className="flex items-center gap-1">
      <Link
        href={profileLink.href}
        onClick={() => setOpenMobile(false)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-sidebar-accent",
          active && "bg-white shadow-[0_1px_2px_rgb(26_39_68/0.08)] hover:bg-white"
        )}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt=""
            className="size-9 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white">
            {fullName?.charAt(0) ?? "?"}
          </span>
        )}
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink">
            {fullName || profileLink.label}
          </span>
          <span className="block text-xs text-gray-500">{getRoleLabel(role)}</span>
        </span>
      </Link>
      <form action="/auth/logout" method="POST">
        <button
          type="submit"
          title="התנתקות"
          aria-label="התנתקות"
          className="flex size-9 items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-sidebar-accent hover:text-ink"
        >
          <LogOut className="size-[1.125rem] -scale-x-100" />
        </button>
      </form>
    </div>
  );
}

export function AppSidebarLayout({
  role,
  fullName,
  avatarUrl,
  showDemoDayResults,
  children,
}: AppSidebarProps) {
  const groups = getGroups(role, showDemoDayResults);
  const tabLinks = [...groups.flatMap((g) => g.links).slice(0, 3), profileLink];

  return (
    <SidebarProvider>
      <Sidebar side="right" collapsible="offcanvas" className="border-s-0">
        <SidebarHeader className="flex-row items-center justify-between px-6 pt-6 pb-4">
          <Link href="/" dir="ltr" aria-label="OfekTech">
            <img src="/logo.png" alt="OfekTech" className="h-9 w-auto object-contain" />
          </Link>
          <div className="hidden md:block">
            <NotificationBell />
          </div>
        </SidebarHeader>

        <SidebarContent className="gap-0 pb-4">
          <SidebarNav groups={groups} />
        </SidebarContent>

        <SidebarFooter className="gap-2 border-t border-sidebar-border px-3 py-3">
          <UserBlock fullName={fullName} avatarUrl={avatarUrl} role={role} />
          <span className="px-2 text-[0.6875rem] text-gray-400" dir="ltr">
            v{APP_VERSION}
          </span>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="flex min-h-screen min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-white/95 px-5 py-2.5 backdrop-blur md:hidden">
          <Link href="/" aria-label="OfekTech">
            <img src="/logo.png" alt="OfekTech" className="h-7 w-auto" />
          </Link>
          <NotificationBell />
        </header>
        <div className="flex-1">{children}</div>
        <Footer />
        <div className="h-16 md:hidden" aria-hidden />
        <MobileTabBar links={tabLinks} />
        <ProfileCompletionPrompt />
        <EndingCheckinPrompt />
      </SidebarInset>
    </SidebarProvider>
  );
}
