/**
 * Saved delivery choices and allowed PIN codes (settings table, one JSON row each).
 * Rules: lib/field-delivery-rules.ts.
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import {
  ALLOWED_PINS_KEY,
  DELIVERY_SETTINGS_KEY,
  parseAllowedPins,
  parseDeliverySettings,
  pinAllowed,
  pinNotAllowedMessage,
  type AllowedPins,
  type DeliverySettings,
} from "@/lib/field-delivery-rules";

async function readSetting(key: string): Promise<string | null> {
  const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1);
  return row?.value ?? null;
}

async function writeSetting(key: string, value: string) {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function getDeliverySettings(): Promise<DeliverySettings> {
  try {
    return parseDeliverySettings(await readSetting(DELIVERY_SETTINGS_KEY));
  } catch (err) {
    console.error("[field-delivery] settings unreadable, using defaults:", err instanceof Error ? err.message : err);
    return parseDeliverySettings(null);
  }
}

export async function saveDeliverySettings(value: DeliverySettings) {
  await writeSetting(DELIVERY_SETTINGS_KEY, JSON.stringify(value));
}

export async function getAllowedPins(): Promise<AllowedPins> {
  return parseAllowedPins(await readSetting(ALLOWED_PINS_KEY));
}

export async function saveAllowedPins(value: AllowedPins) {
  await writeSetting(ALLOWED_PINS_KEY, JSON.stringify(value));
}

/** null when orders may be placed for this PIN, otherwise the message to show. */
export async function pinBlockedMessage(pin: string): Promise<string | null> {
  const rules = await getAllowedPins();
  return pinAllowed(rules, pin) ? null : pinNotAllowedMessage(pin);
}
