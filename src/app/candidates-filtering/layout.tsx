import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "סינון מועמדים — OfekTech",
  robots: { index: false, follow: false, nocache: true },
};

export default function CandidatesFilteringLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-canvas">{children}</div>;
}
