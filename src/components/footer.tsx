import Link from "next/link";
import { APP_VERSION } from "@/lib/version";

const ORG_LINKS = [
  { href: "https://www.ofektech.org", label: "ofektech.org" },
  { href: "https://www.masaelhaofek.org", label: "masaelhaofek.org" },
  {
    href: "https://www.linkedin.com/company/%D7%9E%D7%A1%D7%A2-%D7%90%D7%9C-%D7%94%D7%90%D7%95%D7%A4%D7%A7-%D7%AA%D7%9B%D7%A0%D7%99%D7%AA/",
    label: "LinkedIn",
  },
];

function FooterLines({ tone }: { tone: "light" | "dark" }) {
  const link =
    tone === "light"
      ? "underline-offset-4 transition-colors hover:text-foreground hover:underline"
      : "underline-offset-4 transition-colors hover:text-white hover:underline";
  return (
    <div className="flex flex-col gap-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <span>OfekTech, יזמות, חדשנות וטכנולוגיה</span>
        {ORG_LINKS.map((l) => (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className={link}
          >
            {l.label}
          </a>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <Link href="/terms" className={link}>
          תקנון שימוש
        </Link>
        <Link href="/privacy" className={link}>
          מדיניות פרטיות
        </Link>
        <span>
          נבנה בחיבה על ידי{" "}
          <a
            href="https://www.errn.io"
            target="_blank"
            rel="noopener noreferrer"
            className={link}
          >
            errn.io
          </a>
        </span>
        <span className="tabular">v{APP_VERSION}</span>
      </div>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="px-5 pt-4 pb-8 text-gray-400 md:px-10">
      <div className="mx-auto max-w-6xl border-t border-line pt-5">
        <FooterLines tone="light" />
      </div>
    </footer>
  );
}

export function LoginFooter() {
  return (
    <footer className="relative z-10 mt-auto w-full px-6 py-5 text-gray-500">
      <div className="mx-auto max-w-5xl">
        <FooterLines tone="dark" />
      </div>
    </footer>
  );
}
