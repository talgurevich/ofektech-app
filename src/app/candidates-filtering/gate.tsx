"use client";

import { useActionState } from "react";
import { Lock } from "lucide-react";
import { unlock } from "./actions";

export function PasscodeGate({ next }: { next: string }) {
  const [state, action, pending] = useActionState(unlock, undefined);

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10 bg-[#f4f6f9]">
      <form
        action={action}
        className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-gray-200 p-6 sm:p-8"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#1a2744]/10">
          <Lock className="h-5 w-5 text-[#1a2744]" />
        </div>
        <h1 className="text-center text-xl font-bold text-[#1a2744]">סינון מועמדים — OfekTech</h1>
        <p className="mt-1 mb-6 text-center text-sm text-gray-500">
          העמוד מכיל מידע אישי של מועמדים. הזינו את קוד הגישה של צוות המיון.
        </p>
        <input type="hidden" name="next" value={next} />
        <input
          name="passcode"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          placeholder="קוד גישה"
          className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base outline-none focus:border-[#1a2744] focus:ring-2 focus:ring-[#1a2744]/20"
        />
        {state?.error && <p className="mt-2 text-sm text-red-600">{state.error}</p>}
        <button
          type="submit"
          disabled={pending}
          className="mt-4 w-full rounded-xl bg-[#1a2744] py-3 text-base font-semibold text-white transition hover:bg-[#24345a] disabled:opacity-60"
        >
          {pending ? "בודק…" : "כניסה"}
        </button>
      </form>
    </main>
  );
}
