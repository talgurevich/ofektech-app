"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-start justify-center px-6">
      <h1 className="text-3xl font-bold">המסך לא נטען</h1>
      <p className="mt-3 text-muted-foreground">
        משהו השתבש בטעינת הנתונים. הנתונים שלך לא נפגעו. אפשר לנסות שוב, ואם זה
        חוזר על עצמו, לפנות לצוות התוכנית.
      </p>
      <div className="mt-6 flex gap-2">
        <Button onClick={reset}>לנסות שוב</Button>
        <Button variant="outline" render={<a href="/" />}>
          חזרה לדף הבית
        </Button>
      </div>
      {error.digest && (
        <p className="mt-6 text-xs text-gray-400" dir="ltr">
          {error.digest}
        </p>
      )}
    </main>
  );
}
