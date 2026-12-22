import * as React from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"

const WIDTHS = {
  narrow: "max-w-2xl",
  default: "max-w-4xl",
  wide: "max-w-6xl",
  full: "max-w-none",
} as const

/**
 * The outer frame of every screen. Content sits straight on the page; there is
 * no card around it. `as="div"` is for routes whose layout already renders <main>.
 */
function Page({
  width = "default",
  as: Tag = "main",
  className,
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  width?: keyof typeof WIDTHS
  as?: "main" | "div"
}) {
  return (
    <Tag
      data-slot="page"
      className={cn(
        "mx-auto w-full animate-page-in px-5 pt-8 pb-16 md:px-10 md:pt-12",
        WIDTHS[width],
        className
      )}
      {...props}
    />
  )
}

/** Title block of a screen: where am I, what is this, what can I do here. */
function PageHeader({
  title,
  description,
  back,
  actions,
  children,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  /** Parent screen, shown as a quiet link above the title. */
  back?: { href: string; label: string }
  actions?: React.ReactNode
  /** Extra line under the description (meta, filters). */
  children?: React.ReactNode
  className?: string
}) {
  return (
    <header data-slot="page-header" className={cn("mb-10", className)}>
      {back && (
        <Link
          href={back.href}
          className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronRight className="size-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-3xl leading-tight font-bold text-foreground md:text-[2.5rem]">
            {title}
          </h1>
          {description && (
            <p className="mt-2 max-w-prose text-base text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </header>
  )
}

/**
 * A titled region of a page. Sections are separated by space and a heading,
 * not by putting each one in a box.
 */
function Section({
  title,
  description,
  action,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  title?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <section data-slot="section" className={cn("mt-12 first:mt-0", className)} {...props}>
      {(title || action) && (
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <div className="min-w-0">
            {title && (
              <h2 className="text-lg font-semibold text-foreground">{title}</h2>
            )}
            {description && (
              <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {action && <div className="shrink-0 text-sm">{action}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

/** A list of rows divided by hairlines. Use instead of a stack of small cards. */
function Rows({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="rows"
      className={cn("rows border-y border-line", className)}
      {...props}
    />
  )
}

function Row({
  className,
  interactive,
  ...props
}: React.ComponentProps<"div"> & { interactive?: boolean }) {
  return (
    <div
      data-slot="row"
      className={cn(
        "flex items-center gap-4 py-3.5",
        interactive &&
          "-mx-3 rounded-xl px-3 transition-colors hover:bg-muted",
        className
      )}
      {...props}
    />
  )
}

/** One figure with its label. Sits in a StatStrip, never in its own box. */
function Stat({
  label,
  value,
  hint,
  className,
}: {
  label: React.ReactNode
  value: React.ReactNode
  hint?: React.ReactNode
  className?: string
}) {
  return (
    <div data-slot="stat" className={cn("min-w-0 px-5 py-1 first:ps-0", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="tabular mt-1 font-display text-4xl leading-none font-bold text-foreground">
        {value}
      </dd>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** A run of stats separated by hairlines. */
function StatStrip({ className, ...props }: React.ComponentProps<"dl">) {
  return (
    <dl
      data-slot="stat-strip"
      className={cn(
        "grid grid-cols-2 gap-y-6 divide-line sm:flex sm:divide-x sm:divide-x-reverse [&>*]:sm:flex-1",
        className
      )}
      {...props}
    />
  )
}

/** What a screen says when there is nothing to show yet, and what to do about it. */
function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center rounded-2xl border border-dashed border-input px-6 py-12 text-center",
        className
      )}
    >
      {Icon && <Icon className="mb-3 size-7 text-gray-400" />}
      <p className="font-medium text-foreground">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export { Page, PageHeader, Section, Rows, Row, Stat, StatStrip, EmptyState }
