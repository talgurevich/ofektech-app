# OfekTech portal design system

The portal is a Hebrew, right-to-left tool for an accelerator programme. It should read like a
well-set programme handbook, not a SaaS admin kit. The old look was "every thing in a white card
on grey". The rule now is the opposite: **content sits on the page; boxes are the exception.**

## Tokens (src/app/globals.css)
Never write hex colours or `bg-[#...]` in components. Use:
- `text-foreground` / `text-ink` navy text, `text-muted-foreground` secondary text, `text-gray-400/500` hints (greys are navy-tinted)
- `bg-background` page (white), `bg-well` soft tinted panel, `bg-muted` hover, `border-line` hairlines
- `bg-primary text-primary-foreground` navy fill; `bg-brand` bright green fill (marks, progress, dots — pair with `text-ink`, never white text)
- `text-brand-ink` green text and links (accessible on white). Never `text-brand` on a light surface
- `bg-warning/20 text-warning-ink`, `bg-destructive/10 text-destructive` for status
- `font-display` (Hebrew serif) only for h1 page titles and large numerals. Everything else is the sans
- `shadow-lift` only for things that float (menus, dialogs). No `shadow-sm/md` on in-page content
- Radius by role: buttons and chips `rounded-full`; inputs `rounded-xl`; panels `rounded-2xl`; rows none

## Building blocks
- `@/components/ui/page`: `Page` (frame; `width` narrow|default|wide; `as="div"` inside /admin, whose layout already renders `<main>` with padding — in /admin do NOT use Page at all, start with `PageHeader`), `PageHeader` (title, description, `back`, `actions`), `Section` (title, description, action), `Rows` + `Row` (hairline-divided list), `StatStrip` + `Stat` (figures in a row, no boxes), `EmptyState`.
- `@/components/ui/button`: `<Button>` variants default (navy, main action) | brand (complete/approve/submit moment only) | outline | secondary | ghost | destructive | link; sizes xs sm default lg icon icon-sm. Has a `loading` prop: use it instead of hand-rolled spinners in buttons. For a `<Link>` styled as a button in a **server** component import `buttonVariants` from `@/components/ui/button-variants`.
- `@/components/ui/card`: `Card` is now a borderless tinted well (`variant="well"`), `variant="outline"` hairline panel, `variant="plain"` no surface.
- `Badge` variants: secondary, outline, success, warning, ink, destructive.
- `Input`, `Textarea` (`@/components/ui/textarea`), `Label`, `Select`, `Dialog`, `Tabs`.
- `@/components/skeletons`: `ListSkeleton`, `RowsSkeleton`, `DetailSkeleton`, `FormSkeleton`, `TableSkeleton`, `DashboardSkeleton` (all take `bare` to drop page padding), built on `Skeleton`.
- Reference implementation: the candidate dashboard in `src/app/page.tsx` (`CandidateDashboard`, `TeamContactCard`) and `src/components/horizon-band.tsx`.

## Layout rules
1. One `PageHeader` per screen. Title says what the screen is; description is one plain sentence or omitted.
2. Sections are separated by whitespace and an h2 (`Section`), not by wrapping each in a Card.
3. A list of things is `Rows`/`Row` with hairlines (or a real `<table>` for tabular data), not a stack of bordered cards. Whole-row links get `interactive`.
4. Use a panel (`Card`/`bg-well rounded-2xl`) only for: a distinct object (a person, a venture summary), a form the user fills, or a callout. Never nest a panel inside a panel; inside a well use hairlines or white (`bg-background`) inputs.
5. Numbers: `StatStrip`/`Stat`, not one card per number with an icon in a coloured square.
6. Icons support text; don't put every icon in a tinted square/circle. Avatars stay round.
7. Forms: label above field, generous vertical rhythm (`space-y-6`), one primary button at the end, `narrow` page width.
8. Mobile first: everything must work at 375px. Tables that can't fit get `overflow-x-auto`. There is a fixed bottom tab bar on mobile; pages already get bottom padding from `Page`.
9. RTL: use logical utilities (`ms-/me-/ps-/pe-/start-/end-/text-start`), not `ml/mr/left/right`, in anything you touch.

## Loading and feedback
- Every client page that loads data in `useEffect` must track an initial `loading` state and render a matching skeleton (`<ListSkeleton bare />` etc. inside the page frame) until the first load resolves. Never render an empty screen that pops in.
- Mutations: disable + `loading` on the button; confirm with `toast.success("…")` / `toast.error("…")` from `sonner` (the Toaster is mounted in the root layout). Replace `alert()` with toasts.
- Empty lists use `EmptyState` with a sentence that says what to do next.

## Copy
Hebrew, plain, sentence case, no exclamation marks, no em dashes. Buttons say what happens ("שמירת שינויים", not "אישור"). Keep existing wording unless it is unclear.

## Do not
- Change data fetching logic, queries, server actions, API calls, routes, auth checks or business rules. This is a presentation refactor. Keep every feature and every field.
- Add gradients, `shadow-sm` cards, hex colours, uppercase tracking labels, or fade-in animations on sections (`AnimatedContainer`/`AnimatedItem` from dashboard-shell should be removed where you touch them; `Page` already animates in).
- Touch `src/components/ui/*`, `src/app/globals.css`, `src/components/app-sidebar.tsx`, `src/components/skeletons.tsx` or files outside your assigned list. If a shared primitive is missing something, work around it locally and mention it in your report.
- Run git commands, `next build`, or `next dev`. Verify with `npx tsc --noEmit` only.
