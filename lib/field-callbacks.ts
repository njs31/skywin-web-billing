/**
 * Callback requests from the Field app (field_callback_requests) and the calls staff log
 * against them (field_callback_notes). Rules: lib/field-callback-rules.ts.
 */
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, fieldCallbackNotes, fieldCallbackRequests } from "@/db/schema";
import { fieldAppUserByPhone } from "@/lib/field-officer-scope";
import type { CallbackStatus } from "@/lib/field-callback-rules";

const phone10 = (phone: string) => String(phone || "").replace(/\D/g, "").slice(-10);

/** The open request for this phone, if any (newest first). */
export async function openCallbackFor(phone: string) {
  const [row] = await db
    .select()
    .from(fieldCallbackRequests)
    .where(and(eq(fieldCallbackRequests.phone, phone10(phone)), ne(fieldCallbackRequests.status, "resolved")))
    .orderBy(desc(fieldCallbackRequests.createdAt))
    .limit(1);
  return row ?? null;
}

/** Files a request, or returns the one already open (a new message is added to it). */
export async function requestCallback(input: { phone: string; role: string; message: string | null }) {
  const phone = phone10(input.phone);
  const open = await openCallbackFor(phone);
  if (open) {
    if (input.message && input.message !== open.message) {
      const message = open.message ? `${open.message}\n\n${input.message}`.slice(-1000) : input.message;
      await db
        .update(fieldCallbackRequests)
        .set({ message, updatedAt: new Date() })
        .where(eq(fieldCallbackRequests.id, open.id));
      return { request: { ...open, message }, created: false };
    }
    return { request: open, created: false };
  }
  let name: string | null = null;
  let customerId: number | null = null;
  if (input.role === "farmer") {
    const [c] = await db
      .select({ id: customers.id, name: customers.name })
      .from(customers)
      .where(sql`right(regexp_replace(coalesce(${customers.phone}, ''), '\\D', '', 'g'), 10) = ${phone}`)
      .orderBy(asc(customers.id))
      .limit(1);
    name = c?.name ?? null;
    customerId = c?.id ?? null;
  } else {
    name = (await fieldAppUserByPhone(phone))?.name ?? null;
  }
  const [request] = await db
    .insert(fieldCallbackRequests)
    .values({ phone, name, role: input.role, customerId, message: input.message })
    .returning();
  return { request, created: true };
}

/** Requests made by this phone today (India time), to stop a phone flooding the list. */
export async function callbacksToday(phone: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(fieldCallbackRequests)
    .where(
      and(
        eq(fieldCallbackRequests.phone, phone10(phone)),
        sql`(${fieldCallbackRequests.createdAt} at time zone 'UTC' at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date`
      )
    );
  return Number(row?.n) || 0;
}

export type CallbackFilter = "open" | "all" | CallbackStatus;

/** Dashboard list, open ones first, newest first; with each request's logged calls. */
export async function listCallbacks(filter: CallbackFilter = "open", limit = 200) {
  const where =
    filter === "all" ? undefined : filter === "open" ? ne(fieldCallbackRequests.status, "resolved") : eq(fieldCallbackRequests.status, filter);
  const rows = await db
    .select({
      request: fieldCallbackRequests,
      village: customers.village,
    })
    .from(fieldCallbackRequests)
    .leftJoin(customers, eq(customers.id, fieldCallbackRequests.customerId))
    .where(where)
    .orderBy(sql`case when ${fieldCallbackRequests.status} = 'new' then 0 else 1 end`, desc(fieldCallbackRequests.createdAt))
    .limit(limit);
  const ids = rows.map((r) => r.request.id);
  const notes = ids.length
    ? await db
        .select()
        .from(fieldCallbackNotes)
        .where(inArray(fieldCallbackNotes.requestId, ids))
        .orderBy(desc(fieldCallbackNotes.createdAt))
    : [];
  return rows.map((r) => ({
    ...r.request,
    village: r.village ?? null,
    createdAt: r.request.createdAt.toISOString(),
    updatedAt: r.request.updatedAt.toISOString(),
    notes: notes
      .filter((n) => n.requestId === r.request.id)
      .map((n) => ({ id: n.id, authorName: n.authorName, note: n.note, statusAfter: n.statusAfter, createdAt: n.createdAt.toISOString() })),
  }));
}

export async function callbackCounts() {
  const rows = await db
    .select({ status: fieldCallbackRequests.status, n: sql<number>`count(*)::int` })
    .from(fieldCallbackRequests)
    .groupBy(fieldCallbackRequests.status);
  const by = Object.fromEntries(rows.map((r) => [r.status, Number(r.n) || 0])) as Record<string, number>;
  const all = rows.reduce((sum, r) => sum + (Number(r.n) || 0), 0);
  return { all, open: all - (by.resolved ?? 0), ...by };
}

export async function logCallback(input: { requestId: number; status: CallbackStatus; note: string | null; authorId: number; authorName: string }) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .update(fieldCallbackRequests)
      .set({ status: input.status, updatedAt: new Date() })
      .where(eq(fieldCallbackRequests.id, input.requestId))
      .returning({ id: fieldCallbackRequests.id });
    if (!row) throw new Error("This request no longer exists.");
    await tx.insert(fieldCallbackNotes).values({
      requestId: input.requestId,
      authorId: input.authorId,
      authorName: input.authorName,
      note: input.note,
      statusAfter: input.status,
    });
  });
}
