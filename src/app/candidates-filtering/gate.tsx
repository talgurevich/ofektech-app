"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { unlock } from "./actions";

export function PasscodeGate({ next }: { next: string }) {
  const [state, action, pending] = useActionState(unlock, undefined);

  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <form action={action} className="w-full max-w-sm animate-page-in">
        <h1 className="text-3xl leading-tight font-bold text-foreground">סינון מועמדים</h1>
        <p className="mt-2 text-muted-foreground">
          העמוד מכיל מידע אישי של מועמדים. הזינו את קוד הגישה של צוות המיון.
        </p>
        <input type="hidden" name="next" value={next} />
        <div className="mt-8 space-y-2">
          <Label htmlFor="passcode">קוד גישה</Label>
          <Input
            id="passcode"
            name="passcode"
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            placeholder="קוד גישה"
            aria-invalid={state?.error ? true : undefined}
            className="h-12"
          />
          {state?.error && (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}
        </div>
        <Button type="submit" size="lg" loading={pending} className="mt-6 w-full">
          {pending ? "בודק…" : "כניסה"}
        </Button>
      </form>
    </main>
  );
}
