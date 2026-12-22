import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "סינון מועמדים — OfekTech",
  robots: { index: false, follow: false, nocache: true },
};

export default function CandidatesFilteringLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 pt-6 md:px-10">
        <Link href="/candidates-filtering" className="inline-block">
          <img src="/logo.png" alt="OfekTech" className="h-7 w-auto" />
        </Link>
        <span className="text-sm text-muted-foreground">סינון מועמדים</span>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
      {/* Room for the fixed previous/next bar on the candidate screen on phones. */}
      <div className="pb-16 sm:pb-0">
        <Footer />
      </div>
    </div>
  );
}
