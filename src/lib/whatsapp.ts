const TWILIO_BASE = "https://api.twilio.com/2010-04-01";

type SendResult = {
  ok: boolean;
  messageSid?: string;
  status?: string;
  error?: string;
  raw?: unknown;
};

function config() {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  if (!accountSid || !authToken || !from) {
    throw new Error(
      "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_WHATSAPP_FROM must be set"
    );
  }
  return { accountSid, authToken, from };
}

// Strip everything that isn't a digit, then normalize to E.164 with leading +.
// Israeli local numbers like "0501234567" become "+972501234567".
export function normalizeIsraeliPhone(input: string): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, "");
  if (!digits) return null;
  let e164: string;
  if (digits.startsWith("972")) e164 = digits;
  else if (digits.startsWith("0")) e164 = "972" + digits.slice(1);
  else e164 = digits;
  return "+" + e164;
}

async function postMessage(form: URLSearchParams): Promise<SendResult> {
  const { accountSid, authToken } = config();
  const url = `${TWILIO_BASE}/Accounts/${accountSid}/Messages.json`;
  const auth = Buffer.from(`${accountSid}:${authToken}`).toString("base64");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });

  const json = (await res.json().catch(() => null)) as
    | { sid?: string; status?: string; message?: string; code?: number }
    | null;

  if (!res.ok) {
    return {
      ok: false,
      error: json?.message || `HTTP ${res.status}`,
      raw: json,
    };
  }
  return { ok: true, messageSid: json?.sid, status: json?.status, raw: json };
}

// Send a free-form text. Only deliverable within the 24h conversation window
// after the recipient last messaged us. Outside that window, use a template.
export async function sendWhatsAppText(opts: {
  to: string;
  text: string;
}): Promise<SendResult> {
  const to = normalizeIsraeliPhone(opts.to);
  if (!to) return { ok: false, error: "invalid recipient phone" };
  const { from } = config();

  const form = new URLSearchParams();
  form.set("From", `whatsapp:${from}`);
  form.set("To", `whatsapp:${to}`);
  form.set("Body", opts.text);
  return postMessage(form);
}

// Send a pre-approved template (Twilio Content API). `contentSid` is the
// HX... id of a Content template configured at https://console.twilio.com/us1/develop/content.
// `variables` map is JSON-stringified per Twilio's API.
export async function sendWhatsAppTemplate(opts: {
  to: string;
  contentSid: string;
  variables?: Record<string, string>;
}): Promise<SendResult> {
  const to = normalizeIsraeliPhone(opts.to);
  if (!to) return { ok: false, error: "invalid recipient phone" };
  const { from } = config();

  const form = new URLSearchParams();
  form.set("From", `whatsapp:${from}`);
  form.set("To", `whatsapp:${to}`);
  form.set("ContentSid", opts.contentSid);
  if (opts.variables && Object.keys(opts.variables).length > 0) {
    form.set("ContentVariables", JSON.stringify(opts.variables));
  }
  return postMessage(form);
}
