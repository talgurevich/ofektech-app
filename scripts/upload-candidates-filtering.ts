#!/usr/bin/env tsx
/**
 * Uploads the candidates JSON behind /candidates-filtering to a private
 * Supabase Storage bucket. The JSON holds applicant PII, so it must never be
 * committed to this repo: keep it outside the project folder.
 *
 * Usage:
 *   tsx scripts/upload-candidates-filtering.ts /path/to/candidates.json
 */

import { readFileSync } from "fs";
import { resolve } from "path";
import { createClient } from "@supabase/supabase-js";

const envPath = resolve(process.cwd(), ".env.local");
for (const line of readFileSync(envPath, "utf8").split("\n")) {
  const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) {
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    process.env[m[1]] = v;
  }
}

const BUCKET = "candidates-filtering";
const OBJECT = "candidates.json";

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Pass the path to candidates.json");
  const body = readFileSync(resolve(file), "utf8");
  const parsed = JSON.parse(body);
  if (!Array.isArray(parsed.candidates)) throw new Error("No candidates array in file");

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );

  const { data: buckets, error: listErr } = await supabase.storage.listBuckets();
  if (listErr) throw listErr;
  if (!buckets.some((b) => b.name === BUCKET)) {
    const { error } = await supabase.storage.createBucket(BUCKET, { public: false });
    if (error) throw error;
    console.log(`Created private bucket ${BUCKET}`);
  }

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(OBJECT, new Blob([body], { type: "application/json" }), { upsert: true });
  if (error) throw error;
  console.log(`Uploaded ${parsed.candidates.length} candidates to ${BUCKET}/${OBJECT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
