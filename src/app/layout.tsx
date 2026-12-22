import type { Metadata } from "next";
import "./globals.css";
import { Frank_Ruhl_Libre, IBM_Plex_Sans_Hebrew } from "next/font/google";
import { cn } from "@/lib/utils";
import { ProgressBar } from "@/components/progress-bar";
import { SidebarWrapper } from "@/components/sidebar-wrapper";
import { Toaster } from "@/components/ui/sonner";

// Body: a Hebrew-first sans with matching Latin. Display: a Hebrew serif for
// page titles and large numerals only.
const plex = IBM_Plex_Sans_Hebrew({
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});
const frank = Frank_Ruhl_Libre({
  subsets: ["hebrew", "latin"],
  weight: ["500", "700"],
  variable: "--font-display-he",
  display: "swap",
});

// All pages require auth/env vars at runtime — skip static prerendering
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "OfekTech Portal",
  description: "פורטל מאיץ אופקטק — יזמות, חדשנות וטכנולוגיה",
  openGraph: {
    title: "OfekTech Portal",
    description: "פורטל מאיץ אופקטק — יזמות, חדשנות וטכנולוגיה",
    siteName: "אופקטק — OfekTech",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl" className={cn("font-sans", plex.variable, frank.variable)}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ProgressBar />
        <SidebarWrapper>{children}</SidebarWrapper>
        <Toaster position="bottom-center" dir="rtl" />
      </body>
    </html>
  );
}
