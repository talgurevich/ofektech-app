import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const WIDTHS = {
  narrow: "max-w-2xl",
  default: "max-w-4xl",
  wide: "max-w-6xl",
} as const

type Width = keyof typeof WIDTHS

function Frame({
  width = "default",
  bare,
  children,
}: {
  width?: Width
  /** Skip the page padding: for use inside a layout or a client page that already has it. */
  bare?: boolean
  children: React.ReactNode
}) {
  return (
    <div
      role="status"
      aria-label="טוען"
      className={cn(
        !bare && "mx-auto w-full px-5 pt-8 pb-16 md:px-10 md:pt-12",
        !bare && WIDTHS[width]
      )}
    >
      {children}
    </div>
  )
}

function HeaderSkeleton({ action }: { action?: boolean }) {
  return (
    <div className="mb-10 flex items-end justify-between gap-6">
      <div className="space-y-3">
        <Skeleton className="h-10 w-56 md:w-72" />
        <Skeleton className="h-4 w-72 md:w-96" />
      </div>
      {action && <Skeleton className="h-10 w-32 rounded-full" />}
    </div>
  )
}

/** Rows of a list: avatar or marker, two lines, trailing meta. */
export function RowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="rows border-y border-line">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 py-4">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4" style={{ width: `${38 + ((i * 17) % 30)}%` }} />
            <Skeleton className="h-3" style={{ width: `${22 + ((i * 11) % 20)}%` }} />
          </div>
          <Skeleton className="hidden h-6 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  )
}

/** A list or directory screen. */
export function ListSkeleton({
  width,
  bare,
  rows = 7,
  action = true,
  filters,
}: {
  width?: Width
  bare?: boolean
  rows?: number
  action?: boolean
  filters?: boolean
}) {
  return (
    <Frame width={width} bare={bare}>
      <HeaderSkeleton action={action} />
      {filters && (
        <div className="mb-6 flex gap-2">
          <Skeleton className="h-10 flex-1 rounded-xl" />
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
      )}
      <RowsSkeleton rows={rows} />
    </Frame>
  )
}

/** A home screen: the horizon band, a strip of figures, then two columns. */
export function DashboardSkeleton({
  width = "wide",
  bare,
}: {
  width?: Width
  bare?: boolean
}) {
  return (
    <Frame width={width} bare={bare}>
      <Skeleton className="h-52 rounded-3xl" />
      <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-9 w-16" />
          </div>
        ))}
      </div>
      <div className="mt-12 grid gap-12 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <Skeleton className="mb-4 h-5 w-32" />
          <RowsSkeleton rows={4} />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      </div>
    </Frame>
  )
}

/** A single record: a venture, a person, a candidate. */
export function DetailSkeleton({ width, bare }: { width?: Width; bare?: boolean }) {
  return (
    <Frame width={width} bare={bare}>
      <Skeleton className="mb-4 h-4 w-24" />
      <div className="mb-10 flex items-center gap-5">
        <Skeleton className="size-20 shrink-0 rounded-full" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
      </div>
      <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-3">
          <Skeleton className="h-5 w-28" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-4" style={{ width: `${95 - i * 9}%` }} />
          ))}
          <div className="pt-8">
            <RowsSkeleton rows={3} />
          </div>
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </Frame>
  )
}

/** A form or questionnaire. */
export function FormSkeleton({
  width = "narrow",
  bare,
  fields = 5,
}: {
  width?: Width
  bare?: boolean
  fields?: number
}) {
  return (
    <Frame width={width} bare={bare}>
      <HeaderSkeleton />
      <div className="space-y-7">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-2.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className={cn("rounded-xl", i % 3 === 2 ? "h-24" : "h-10")} />
          </div>
        ))}
        <Skeleton className="h-10 w-36 rounded-full" />
      </div>
    </Frame>
  )
}

/** A dense grid of data: the workbook, results tables. */
export function TableSkeleton({
  width = "wide",
  bare,
  rows = 8,
  cols = 5,
}: {
  width?: Width
  bare?: boolean
  rows?: number
  cols?: number
}) {
  return (
    <Frame width={width} bare={bare}>
      <HeaderSkeleton action />
      <div className="mb-5 flex gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-24 rounded-full" />
        ))}
      </div>
      <div className="rows border-y border-line">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex gap-6 py-4">
            {Array.from({ length: cols }).map((_, c) => (
              <Skeleton
                key={c}
                className={cn("h-4 flex-1", c === 0 && "flex-[2]", r === 0 && "h-3 opacity-70")}
              />
            ))}
          </div>
        ))}
      </div>
    </Frame>
  )
}

/** For standalone public screens: a small mark in the middle, nothing else. */
export function QuietLoading() {
  return (
    <div role="status" aria-label="טוען" className="flex min-h-[60vh] items-center justify-center">
      <span className="size-7 animate-spin rounded-full border-[3px] border-brand border-e-transparent" />
    </div>
  )
}
