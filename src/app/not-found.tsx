import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-start justify-center px-6">
      <h1 className="text-3xl font-bold">העמוד לא נמצא</h1>
      <p className="mt-3 text-muted-foreground">
        ייתכן שהקישור ישן או שהעמוד הועבר.
      </p>
      <Link href="/" className={buttonVariants({ className: "mt-6" })}>
        חזרה לדף הבית
      </Link>
    </main>
  );
}
