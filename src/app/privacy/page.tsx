import Link from "next/link";
import { Footer } from "@/components/footer";
import { Page, PageHeader } from "@/components/ui/page";

export const metadata = {
  title: "מדיניות פרטיות — OfekTech",
  description: "מדיניות הפרטיות של פורטל OfekTech",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto w-full max-w-2xl px-5 pt-6 md:px-10">
        <Link href="/login" className="inline-block">
          <img src="/logo.png" alt="OfekTech" className="h-7 w-auto" />
        </Link>
      </header>

      <Page width="narrow" className="flex-1">
        <PageHeader
          title="מדיניות פרטיות"
          description="תאריך עדכון אחרון: 21 באפריל 2026"
          back={{ href: "/login", label: "חזרה לפורטל" }}
        />

        <article className="max-w-[62ch] space-y-10 text-[1.0625rem] leading-8 text-gray-700">
          <Section title="1. כללי">
            מדיניות זו מפרטת כיצד פורטל OfekTech ("הפורטל") אוסף, משתמש, שומר
            ומגן על המידע האישי של המשתמשים. השימוש בפורטל כפוף למדיניות זו
            ולתקנון השימוש.
          </Section>

          <Section title="2. המידע שאנו אוספים">
            <p>בעת השימוש בפורטל אנו אוספים את סוגי המידע הבאים:</p>
            <ul className="list-disc space-y-2 ps-6 marker:text-gray-400">
              <li>
                <strong className="font-semibold text-foreground">פרטי זיהוי:</strong> שם מלא, כתובת אימייל, מספר טלפון
                (אופציונלי), תמונת פרופיל.
              </li>
              <li>
                <strong className="font-semibold text-foreground">פרטי תפקיד וארגון:</strong> תפקיד בתוכנית (יזם/ת,
                מנטור/ית, מאזין/ת, מנהל/ת), שיוך למיזם, שיוך למחזור (קוהורט),
                תפקיד בתוך המיזם, תחומי התמחות.
              </li>
              <li>
                <strong className="font-semibold text-foreground">תוכן שהוזן ישירות:</strong> חוברת עבודה, פרקי מדריך,
                משובים על הרצאות ופגישות מנטורינג, צ&apos;ק-אינים שבועיים
                וחודשיים, פעילות במיזם, ביוגרפיה, לינק ללינקדאין, סיסמה/מוטו אישי.
              </li>
              <li>
                <strong className="font-semibold text-foreground">מטא-דאטה ופעילות:</strong> לוגים של אירועי התחברות,
                עדכוני תוכן, תאריכי יצירה ועריכה של רשומות.
              </li>
            </ul>
          </Section>

          <Section title="3. כיצד אנו אוספים את המידע">
            <ul className="list-disc space-y-2 ps-6 marker:text-gray-400">
              <li>
                <strong className="font-semibold text-foreground">ישירות ממך:</strong> בעת הזמנה לפורטל, עדכון פרופיל
                והזנת תכנים בכלים השונים.
              </li>
              <li>
                <strong className="font-semibold text-foreground">דרך ספק הזיהוי:</strong> בעת כניסה באמצעות חשבון Google
                (OAuth) או קישור קסם (Magic Link) שנשלח לאימייל.
              </li>
              <li>
                <strong className="font-semibold text-foreground">באופן אוטומטי:</strong> מטא-דאטה טכנית כגון חותמות זמן
                של פעולות.
              </li>
            </ul>
          </Section>

          <Section title="4. השימושים במידע">
            <ul className="list-disc space-y-2 ps-6 marker:text-gray-400">
              <li>הפעלה שוטפת של התוכנית, ניהול מיזמים ושיבוץ מנטורים.</li>
              <li>תקשורת בין יזמים, מנטורים וצוות התוכנית.</li>
              <li>ניתוח והערכה פנימית של התוכנית לצורך שיפור מתמשך.</li>
              <li>
                שליחת התראות מערכת (למשל משימות חדשות, השלמת מדריך) ועדכונים
                הנוגעים לתוכנית.
              </li>
              <li>עמידה בדרישות החוק, התגוננות משפטית ואבטחת מידע.</li>
            </ul>
          </Section>

          <Section title="5. מי רואה את המידע שלך">
            <ul className="list-disc space-y-2 ps-6 marker:text-gray-400">
              <li>
                <strong className="font-semibold text-foreground">צוות התוכנית (מנהלים):</strong> רואה את מלוא המידע לצורך
                תפעול.
              </li>
              <li>
                <strong className="font-semibold text-foreground">המנטור/ית המשויך/ת למיזם שלך:</strong> רואה את התכנים
                המשותפים של המיזם (חוברת עבודה, מדריך, משובים) ואת פעילות חברי
                המיזם.
              </li>
              <li>
                <strong className="font-semibold text-foreground">חברי המיזם שלך:</strong> רואים את התוכן המשותף של המיזם
                ואת פרופיל החברים האחרים.
              </li>
              <li>
                <strong className="font-semibold text-foreground">משתמשי הפורטל בכללותו:</strong> רואים פרטי פרופיל
                בסיסיים (שם, תמונה, תפקיד) של משתמשים אחרים בתוך הפורטל.
              </li>
            </ul>
          </Section>

          <Section title="6. ספקי שירות צד שלישי">
            <p>אנו נעזרים בספקי שירות כדי לתפעל את הפורטל:</p>
            <ul className="list-disc space-y-2 ps-6 marker:text-gray-400">
              <li>
                <strong className="font-semibold text-foreground">Supabase:</strong> מסד הנתונים ושירות האימות שלנו. מארח
                את הנתונים בצורה מאובטחת.
              </li>
              <li>
                <strong className="font-semibold text-foreground">Google:</strong> שירות כניסה באמצעות חשבון Google (OAuth)
                — רק אם בחרת להשתמש בו.
              </li>
              <li>
                <strong className="font-semibold text-foreground">Resend:</strong> שליחת אימיילים תפעוליים (הזמנות,
                התראות, קישורי קסם).
              </li>
              <li>
                <strong className="font-semibold text-foreground">Slack:</strong> קבלת התראות אירועים פנימיות לצוות
                התוכנית.
              </li>
              <li>
                <strong className="font-semibold text-foreground">Vercel:</strong> שירות אירוח ופריסה של הפורטל.
              </li>
            </ul>
            <p>
              ספקים אלה כפופים למדיניות הפרטיות ולהתחייבויות האבטחה שלהם, ואיננו
              משתפים את המידע שלך עם צדדים שלישיים אחרים ללא רשותך.
            </p>
          </Section>

          <Section title="7. אבטחת מידע">
            <ul className="list-disc space-y-2 ps-6 marker:text-gray-400">
              <li>הנתונים מוצפנים במעבר (HTTPS) ובמנוחה אצל ספק המסד.</li>
              <li>
                בקרת גישה מבוצעת באמצעות Row-Level Security (RLS) — כל שאילתה
                מוגבלת לפי התפקיד והשיוך של המשתמש/ת.
              </li>
              <li>
                אנו מתחייבים להתריע על אירועי אבטחה משמעותיים בהתאם לחובה על פי
                דין, אך איננו יכולים להבטיח אבטחה מוחלטת.
              </li>
            </ul>
          </Section>

          <Section title="8. זכויותיך">
            <ul className="list-disc space-y-2 ps-6 marker:text-gray-400">
              <li>זכות עיון במידע האישי שלך.</li>
              <li>זכות לבקש תיקון מידע שגוי או עדכון.</li>
              <li>
                זכות לבקש מחיקת חשבון ומידע אישי, בכפוף לחובות שמירה מכוח חוק או
                לצרכים תפעוליים חיוניים.
              </li>
              <li>זכות לבקש ייצוא של המידע האישי שלך בפורמט נגיש.</li>
            </ul>
            <p>
              למימוש הזכויות ניתן לפנות אלינו באימייל:{" "}
              <a
                href="mailto:ofektech.innovation@gmail.com"
                className="text-brand-ink underline underline-offset-4 hover:no-underline"
                dir="ltr"
              >
                ofektech.innovation@gmail.com
              </a>
              .
            </p>
          </Section>

          <Section title="9. שמירת המידע">
            נשמור את המידע כל עוד החשבון שלך פעיל או כל עוד יש צורך לצורך המטרות
            המפורטות במדיניות זו ועמידה בדרישות חוקיות. לאחר מחיקת חשבון, ייתכן
            שחלק מהמידע יישאר בגיבויים לתקופה מוגבלת לפני מחיקה מלאה.
          </Section>

          <Section title="10. קבצי Cookies וסיבת שימוש">
            הפורטל משתמש בקבצי עוגיות (Cookies) חיוניים בלבד — לצורך אימות,
            שמירת מצב התחברות והעדפות מערכת. איננו משתמשים בקבצי Cookie לצרכי
            פרסום או מעקב צד שלישי.
          </Section>

          <Section title="11. קטינים">
            הפורטל מיועד למשתתפים בתוכנית בגירים בלבד. איננו אוספים מידע במתכוון
            מקטינים מתחת לגיל 18.
          </Section>

          <Section title="12. שינויים במדיניות">
            מדיניות זו עשויה להתעדכן מעת לעת. הגרסה המעודכנת תפורסם בעמוד זה
            עם תאריך העדכון. במקרה של שינוי מהותי, נעדכן את המשתמשים באמצעים
            סבירים.
          </Section>

          <Section title="13. יצירת קשר">
            לשאלות בנושא הפרטיות או למימוש זכויות ניתן לפנות לצוות התוכנית:
            <br />
            <a
              href="mailto:ofektech.innovation@gmail.com"
              className="text-brand-ink underline underline-offset-4 hover:no-underline"
              dir="ltr"
            >
              ofektech.innovation@gmail.com
            </a>
          </Section>

          <p className="border-t border-line pt-6 text-sm leading-relaxed text-muted-foreground">
            המדיניות מנוסחת בלשון זכר לשם הנוחות בלבד ומופנית לנשים וגברים כאחד.
          </p>
        </article>
      </Page>

      <Footer />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xl leading-snug font-semibold text-foreground">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}
