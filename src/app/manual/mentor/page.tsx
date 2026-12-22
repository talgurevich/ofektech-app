import Link from "next/link";
import { Footer } from "@/components/footer";
import { Page, PageHeader, Section } from "@/components/ui/page";

export const metadata = {
  title: "מדריך למנטורים — כניסה לפורטל OfekTech",
  description: "איך להתחבר לפורטל OfekTech כמנטור/ית",
};

export default function MentorManualPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto w-full max-w-2xl px-5 pt-6 md:px-10">
        <Link href="/login" className="inline-block">
          <img src="/logo.png" alt="OfekTech" className="h-7 w-auto" />
        </Link>
      </header>

      <Page width="narrow" className="flex-1">
        <PageHeader
          title="מדריך למנטורים"
          description="כך מתחברים לפורטל"
          back={{ href: "/login", label: "חזרה לפורטל" }}
        />

        <article className="max-w-[62ch] text-[1.0625rem] leading-8 text-gray-700">
          <p>לאחר שתקבלו מייל הזמנה מצוות OfekTech, תוכלו להתחבר לפורטל.</p>

          <p className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-y border-line py-4">
            <span className="text-sm text-muted-foreground">כתובת הפורטל</span>
            <a
              href="https://ofektech-portal.co.il"
              className="text-lg font-semibold text-brand-ink underline-offset-4 hover:underline"
              dir="ltr"
            >
              ofektech-portal.co.il
            </a>
          </p>

          <Section title="שני אופני התחברות" className="mt-12">
            <ol className="space-y-6">
              <Option
                num={1}
                title="כניסה עם Google"
                body={
                  <>
                    לחצו על <strong className="font-semibold text-foreground">"כניסה עם Google"</strong>{" "}
                    והתחברו עם חשבון Google שלכם. לא חייב להיות חשבון Gmail: כל
                    חשבון שמחובר לשירות Google (גם חשבון ארגוני) יעבוד.
                  </>
                }
              />
              <Option
                num={2}
                title="קישור לאימייל (Magic Link)"
                body={
                  <>
                    הכניסו את כתובת האימייל שבה הוזמנתם ולחצו{" "}
                    <strong className="font-semibold text-foreground">"שלח לי קישור להתחברות"</strong>.
                    יגיע אליכם מייל עם קישור חד-פעמי. לחיצה עליו תכניס אתכם
                    ישירות לפורטל.
                  </>
                }
              />
            </ol>
          </Section>

          <div className="mt-12 rounded-2xl bg-well px-5 py-4 text-base leading-relaxed">
            <strong className="font-semibold text-foreground">חשוב: </strong>רק משתמשים שהוזמנו
            במפורש על ידי צוות התוכנית יכולים להיכנס לפורטל. אם נתקלתם בבעיה,
            פנו אלינו ב-
            <a
              href="mailto:ofektech.innovation@gmail.com"
              className="text-brand-ink underline underline-offset-4 hover:no-underline"
              dir="ltr"
            >
              ofektech.innovation@gmail.com
            </a>
            .
          </div>
        </article>
      </Page>

      <Footer />
    </div>
  );
}

function Option({
  num,
  title,
  body,
}: {
  num: number;
  title: string;
  body: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-4">
      <span
        aria-hidden
        className="tabular w-7 shrink-0 font-display text-4xl leading-none font-bold text-brand-ink"
      >
        {num}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-1">{body}</p>
      </div>
    </li>
  );
}
