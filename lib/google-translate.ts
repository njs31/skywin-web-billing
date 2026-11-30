/**
 * English → Tamil with Google Cloud Translation (Basic, v2 REST). The key lives only on the
 * server, in GOOGLE_TRANSLATE_API_KEY (.env.production), never in the app or the browser.
 * No SDK: one HTTPS call. Pricing (Nov 2026): first 500,000 characters a month free.
 */
const ENDPOINT = "https://translation.googleapis.com/language/translate/v2";

export class TranslateNotSetUp extends Error {
  constructor() {
    super("Automatic Tamil translation isn't set up yet (no Google Translate key on the server). Type the Tamil yourself, or send in English only.");
  }
}

function decodeEntities(text: string) {
  return text
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** Translates each text (empty ones stay empty), keeping their order. */
export async function translateEnglishToTamil(texts: string[]): Promise<string[]> {
  const key = process.env.GOOGLE_TRANSLATE_API_KEY?.trim();
  if (!key) throw new TranslateNotSetUp();
  const wanted = texts.map((text) => text.trim());
  const q = wanted.filter(Boolean);
  if (!q.length) return wanted.map(() => "");
  const res = await fetch(`${ENDPOINT}?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ q, source: "en", target: "ta", format: "text" }),
    signal: AbortSignal.timeout(15000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: { translations?: Array<{ translatedText?: string }> };
    error?: { message?: string };
  };
  if (!res.ok) {
    console.error("[translate] google", res.status, json.error?.message);
    throw new Error("Google Translate didn't answer. Try again, or type the Tamil yourself.");
  }
  const out = (json.data?.translations ?? []).map((t) => decodeEntities(t.translatedText ?? ""));
  let i = 0;
  return wanted.map((text) => (text ? out[i++] ?? "" : ""));
}
