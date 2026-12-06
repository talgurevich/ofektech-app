import { createHash, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/server";

// Applicant data lives in a private Storage bucket, never in this (public)
// repo. Upload it with scripts/upload-candidates-filtering.ts.
export const CANDIDATES_BUCKET = "candidates-filtering";
export const CANDIDATES_OBJECT = "candidates.json";

export const ACCESS_COOKIE = "cf_access";

export type QA = { q: string; a: string };

export type Candidate = {
  id: number;
  name: string;
  submittedAt: string;
  phone: string;
  email: string;
  city: string;
  program: string;
  social: string;
  hasPartner: string;
  stageA: { venture: string; profile: string; notes: string; status: string };
  sections: { about: QA[]; venture: QA[]; team: QA[]; extra: QA[] };
};

export type CandidatesData = {
  title: string;
  generatedAt: string;
  cohortInsights: string;
  candidates: Candidate[];
};

function passcode() {
  return process.env.CANDIDATES_FILTERING_PASSCODE?.trim() || "";
}

// The cookie holds a hash of the passcode, so changing the env var
// signs everyone out.
export function accessToken(code: string) {
  return createHash("sha256").update(`ofektech-candidates:${code}`).digest("hex");
}

export function checkPasscode(input: string) {
  const expected = passcode();
  if (!expected) return false;
  const a = Buffer.from(accessToken(input.trim()));
  const b = Buffer.from(accessToken(expected));
  return timingSafeEqual(a, b);
}

export async function hasAccess() {
  const expected = passcode();
  if (!expected) return false;
  const store = await cookies();
  const token = store.get(ACCESS_COOKIE)?.value;
  if (!token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(accessToken(expected));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function loadCandidates(): Promise<CandidatesData | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.storage
    .from(CANDIDATES_BUCKET)
    .download(CANDIDATES_OBJECT);
  if (error || !data) return null;
  return JSON.parse(await data.text()) as CandidatesData;
}

/** Turns "https://…" (possibly with a "name - " prefix) into a link. */
export function extractUrl(text: string): string | null {
  const m = text.match(/https?:\/\/\S+/);
  return m ? m[0] : null;
}
