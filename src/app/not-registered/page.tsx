import { Mail } from "lucide-react";
import Link from "next/link";
import { Footer } from "@/components/footer";
import { Page } from "@/components/ui/page";
import { buttonVariants } from "@/components/ui/button-variants";

export default function NotRegisteredPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto w-full max-w-2xl px-5 pt-6 md:px-10">
        <Link href="/login" className="inline-block">
          <img src="/logo.png" alt="OfekTech" className="h-7 w-auto" />
        </Link>
      </header>

      <Page width="narrow" className="flex flex-1 flex-col justify-center">
        <h1 className="text-3xl leading-tight font-bold text-foreground md:text-[2.5rem]">
          משתמש/ת לא רשום/ה
        </h1>
        <p className="mt-4 max-w-prose text-base leading-relaxed text-muted-foreground">
          האימייל שלך אינו רשום במערכת פורטל OfekTech.
          <br />
          רק משתמשים שהוזמנו על ידי מנהלי התוכנית יכולים להתחבר.
        </p>

        <div className="mt-8 border-t border-line pt-6">
          <p className="text-sm text-muted-foreground">לשאלות ניתן לפנות אלינו:</p>
          <a
            href="mailto:ofektech.innovation@gmail.com"
            className="mt-1.5 inline-flex items-center gap-2 font-medium text-brand-ink underline-offset-4 hover:underline"
            dir="ltr"
          >
            <Mail className="size-4" />
            ofektech.innovation@gmail.com
          </a>
        </div>

        <div className="mt-10">
          <Link href="/login" className={buttonVariants({ size: "lg" })}>
            חזרה לדף הכניסה
          </Link>
        </div>
      </Page>

      <Footer />
    </div>
  );
}
