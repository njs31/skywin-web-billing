/**
 * "Notify me" on out-of-stock products (farmers only). Pure rules; DB code is in
 * lib/field-stock-alerts.ts and the sender runs from POST /api/field/stock-alerts/run.
 */
import { timingSafeEqual } from "node:crypto";

export type PendingAlert = { id: number; productId: number; phone: string };

/** Alerts whose product a buyer can take again: listed, shown in the app, and stock left after holds. */
export function alertsToSend<T extends PendingAlert>(pending: T[], available: Map<number, number>): T[] {
  return pending.filter((alert) => (available.get(alert.productId) ?? 0) > 0);
}

/** Pending alerts a phone may have at once, so one person can't flood the table. */
export const MAX_ALERTS_PER_PHONE = 50;

/** The run route's secret header, compared in constant time. An unset secret never matches. */
export function cronSecretOk(given: string | null | undefined, secret: string | null | undefined) {
  if (!secret || secret.length < 16 || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
