import { NextRequest } from "next/server";
import { fieldJson, fieldOptions } from "@/lib/field-cors";
import { fieldIdentity, isReviewPhone, rateLimited } from "@/lib/field-auth";
import { cleanCallbackMessage } from "@/lib/field-callback-rules";
import { callbacksToday, openCallbackFor, requestCallback } from "@/lib/field-callbacks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return fieldOptions();
}

function shape(row: { id: number; status: string; message: string | null; createdAt: Date; updatedAt: Date } | null) {
  return row
    ? { id: row.id, status: row.status, message: row.message, requestedAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() }
    : null;
}

/** The signed-in person's open callback request (the app's home card shows its status). */
export async function GET(req: NextRequest) {
  const who = fieldIdentity(req);
  if (!who) return fieldJson({ error: "Unauthorized" }, 401);
  try {
    return fieldJson({ request: shape(await openCallbackFor(who.phone)) });
  } catch (err) {
    return fieldJson({ error: err instanceof Error ? err.message : "Could not load" }, 500);
  }
}

/**
 * "Request a callback" from the app home screen, with an optional message. One open request
 * per phone: asking again adds the new message to it. Every SkyWin staff role sees these on
 * the Field dashboard (/field/callbacks).
 */
export async function POST(req: NextRequest) {
  const who = fieldIdentity(req);
  if (!who) return fieldJson({ error: "Sign in again to request a callback." }, 401);
  if (rateLimited(`callback:${who.phone}`, 6, 60 * 60 * 1000)) {
    return fieldJson({ error: "You've already asked. SkyWin will call you soon." }, 429);
  }
  try {
    const body = (await req.json().catch(() => ({}))) as { message?: string };
    const message = cleanCallbackMessage(body.message) || null;
    // Store reviewers can try the button without filing real requests.
    if (isReviewPhone(who.phone)) {
      const now = new Date();
      return fieldJson({ ok: true, created: true, request: shape({ id: 0, status: "new", message, createdAt: now, updatedAt: now }) });
    }
    const open = await openCallbackFor(who.phone);
    if (!open && (await callbacksToday(who.phone)) >= 3) {
      return fieldJson({ error: "You've asked 3 times today. SkyWin will call you soon." }, 429);
    }
    const { request, created } = await requestCallback({ phone: who.phone, role: who.role, message });
    if (created) console.info("[field/callbacks] requested", { id: request.id, role: who.role });
    return fieldJson({ ok: true, created, request: shape(request) });
  } catch (err) {
    return fieldJson({ error: err instanceof Error ? err.message : "Could not send your request" }, 400);
  }
}
