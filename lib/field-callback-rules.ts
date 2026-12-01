/**
 * "Request a callback" from the Field app home screen (Raja, Demo Day 1 Dec 2026).
 * Pure rules shared by the app API, the dashboard and tests (lib/field-callback-rules.test.ts).
 */

export const CALLBACK_STATUSES = ["new", "contacted", "later", "not_reachable", "resolved"] as const;
export type CallbackStatus = (typeof CALLBACK_STATUSES)[number];

/** Still waiting for SkyWin to finish with it: the app shows it, and a new request reuses it. */
export function callbackIsOpen(status: string) {
  return status !== "resolved";
}

export function callbackStatusFrom(raw: unknown): CallbackStatus | null {
  return (CALLBACK_STATUSES as readonly string[]).includes(String(raw)) ? (raw as CallbackStatus) : null;
}

export function cleanCallbackMessage(raw: unknown) {
  return String(raw ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 500);
}

/** A staff note about a call: the status must be valid; the note is optional but trimmed. */
export function checkCallbackLog(input: { status?: unknown; note?: unknown }) {
  const status = callbackStatusFrom(input.status);
  const note = cleanCallbackMessage(input.note).slice(0, 1000);
  if (!status) return { value: null, error: "Choose the status after this call." };
  if (status === "new") return { value: null, error: "Choose what happened on the call." };
  return { value: { status, note: note || null }, error: null };
}
