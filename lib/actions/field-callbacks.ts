"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/actions/auth";
import { canHandleCallbacks } from "@/lib/user-roles";
import { recordActivity } from "@/lib/queries/activity-logs";
import { callbackStatusFrom, checkCallbackLog } from "@/lib/field-callback-rules";
import { callbackCounts, listCallbacks, logCallback, type CallbackFilter } from "@/lib/field-callbacks";

/** Every SkyWin staff role (not dealers) may see and answer callback requests. */
async function requireCallbackUser() {
  const user = await requireUser();
  if (!canHandleCallbacks(user.role)) throw new Error("Unauthorized.");
  return user;
}

export async function fieldCallbacksPage(filter: string) {
  await requireCallbackUser();
  const f: CallbackFilter = filter === "all" || filter === "open" ? filter : callbackStatusFrom(filter) ?? "open";
  const [requests, counts] = await Promise.all([listCallbacks(f), callbackCounts()]);
  return { filter: f, requests, counts };
}

export async function logFieldCallback(requestId: number, input: { status: string; note: string }) {
  const user = await requireCallbackUser();
  const { value, error } = checkCallbackLog(input);
  if (!value) throw new Error(error ?? "Check the form.");
  const name = user.name.trim() || user.phone || "Staff";
  await logCallback({ requestId, status: value.status, note: value.note, authorId: user.id, authorName: name });
  await recordActivity({
    action: "field.callback",
    message: `${name} logged a call on callback request #${requestId}: ${value.status}`,
    entityType: "field_callback_request",
    entityId: requestId,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  revalidatePath("/field/callbacks");
}
