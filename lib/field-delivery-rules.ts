/**
 * Delivery choices and allowed PIN codes for Field app orders (Raja, 27 Nov and 1 Dec 2026).
 * Pure rules shared by the dashboard, the server and tests (lib/field-delivery-rules.test.ts).
 *
 *  - Standard Delivery (1 to 2 Days): a flat fee set on the Field dashboard; 0 shows as FREE.
 *    Can be switched off. Shown first and picked by default.
 *  - Express Delivery (Same or Next Day): the delivery charge the app always had (rate sheet or
 *    Delhivery, whichever the Shipping module has switched on).
 *  - Allowed PIN codes: when switched on, orders can only be placed for these PINs. Everyone can
 *    still browse products.
 */

export type DeliveryOptionId = "standard" | "express";

export type DeliverySettings = {
  standardEnabled: boolean;
  standardLabel: string;
  /** Flat fee in rupees, GST included. 0 = FREE. */
  standardFee: number;
  expressLabel: string;
};

export const DEFAULT_DELIVERY_SETTINGS: DeliverySettings = {
  standardEnabled: true,
  standardLabel: "Standard Delivery (1 to 2 Days)",
  standardFee: 0,
  expressLabel: "Express Delivery (Same or Next Day)",
};

export const DELIVERY_SETTINGS_KEY = "field_delivery_options";
export const ALLOWED_PINS_KEY = "field_allowed_pincodes";

const MAX_LABEL = 60;
const MAX_FEE = 10000;

function cleanLabel(value: unknown, fallback: string) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_LABEL);
  return text || fallback;
}

/** Reads the saved JSON; anything missing or broken falls back to the defaults. */
export function parseDeliverySettings(raw: string | null | undefined): DeliverySettings {
  let data: Partial<Record<keyof DeliverySettings, unknown>> = {};
  try {
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) data = parsed;
  } catch {
    data = {};
  }
  const fee = Number(data.standardFee);
  return {
    standardEnabled: typeof data.standardEnabled === "boolean" ? data.standardEnabled : DEFAULT_DELIVERY_SETTINGS.standardEnabled,
    standardLabel: cleanLabel(data.standardLabel, DEFAULT_DELIVERY_SETTINGS.standardLabel),
    standardFee: Number.isFinite(fee) && fee >= 0 ? Math.min(MAX_FEE, Math.round(fee * 100) / 100) : DEFAULT_DELIVERY_SETTINGS.standardFee,
    expressLabel: cleanLabel(data.expressLabel, DEFAULT_DELIVERY_SETTINGS.expressLabel),
  };
}

/** Checks what the dashboard sends. Returns the clean value or the problems. */
export function checkDeliverySettings(input: {
  standardEnabled?: unknown;
  standardLabel?: unknown;
  standardFee?: unknown;
  expressLabel?: unknown;
}): { value: DeliverySettings; errors: string[] } {
  const errors: string[] = [];
  const feeText = String(input.standardFee ?? "").trim();
  const fee = feeText === "" ? 0 : Number(feeText);
  if (!Number.isFinite(fee) || fee < 0) errors.push("The Standard Delivery fee must be 0 or more.");
  else if (fee > MAX_FEE) errors.push(`The Standard Delivery fee can be at most ₹${MAX_FEE}.`);
  if (!String(input.standardLabel ?? "").trim()) errors.push("Give Standard Delivery a name.");
  if (!String(input.expressLabel ?? "").trim()) errors.push("Give Express Delivery a name.");
  const value: DeliverySettings = {
    standardEnabled: !!input.standardEnabled,
    standardLabel: cleanLabel(input.standardLabel, DEFAULT_DELIVERY_SETTINGS.standardLabel),
    standardFee: Number.isFinite(fee) && fee >= 0 ? Math.min(MAX_FEE, Math.round(fee * 100) / 100) : 0,
    expressLabel: cleanLabel(input.expressLabel, DEFAULT_DELIVERY_SETTINGS.expressLabel),
  };
  return { value, errors };
}

export type DeliveryChoice = {
  id: DeliveryOptionId;
  label: string;
  amount: number;
  free: boolean;
  transitDays: string;
};

/**
 * The choices for one order, Standard first (when on), then Express priced as before.
 * `express` is the rate the Shipping module gives for this PIN and weight.
 */
export function deliveryChoices(settings: DeliverySettings, express: { amount: number; transitDays?: string }): DeliveryChoice[] {
  const list: DeliveryChoice[] = [];
  if (settings.standardEnabled) {
    list.push({
      id: "standard",
      label: settings.standardLabel,
      amount: settings.standardFee,
      free: settings.standardFee === 0,
      transitDays: "1 - 2 Days",
    });
  }
  list.push({
    id: "express",
    label: settings.expressLabel,
    amount: express.amount,
    free: express.amount === 0,
    transitDays: express.transitDays || "Same or next day",
  });
  return list;
}

/** "standard" or "express" from a request; anything else is null (older apps send nothing). */
export function deliveryOptionFrom(value: unknown): DeliveryOptionId | null {
  return value === "standard" || value === "express" ? value : null;
}

// ---- Allowed PIN codes -----------------------------------------------------------------------

export type AllowedPins = { enabled: boolean; pins: string[] };

/** Every 6-digit PIN in the text (comma, space or line separated), unique and sorted. */
export function pinsFromText(text: string): string[] {
  const found = String(text ?? "").match(/\b\d{6}\b/g) ?? [];
  return [...new Set(found)].sort();
}

export function parseAllowedPins(raw: string | null | undefined): AllowedPins {
  try {
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const pins = Array.isArray(parsed.pins) ? pinsFromText(parsed.pins.join(" ")) : [];
      return { enabled: parsed.enabled === true, pins };
    }
  } catch {
    /* fall through */
  }
  return { enabled: false, pins: [] };
}

/**
 * Whether an order may be placed for this PIN. Off (or no PINs saved yet) = every PIN, as before;
 * the dashboard does not let anyone switch it on with an empty list.
 */
export function pinAllowed(rules: AllowedPins, pin: string): boolean {
  if (!rules.enabled || rules.pins.length === 0) return true;
  const clean = String(pin ?? "").replace(/\D/g, "").slice(0, 6);
  return clean.length === 6 && rules.pins.includes(clean);
}

export function pinNotAllowedMessage(pin: string) {
  return `Sorry, SkyWin does not deliver to PIN ${pin} yet. You can still look at products; orders can't be placed for this PIN.`;
}

// ---- Officer orders: required farmer details (Raja, 1 Dec 2026 point 5) -------------------------

/**
 * When a field officer orders for a farmer, Farmer Name, Mobile Number, Address and PIN code are
 * required. Returns what is missing (empty = fine). `address` is only checked when the app sent it
 * (apps older than Dec 2026 don't send it; they already need an address on the payment screen).
 */
export function missingOfficerOrderFields(input: {
  farmerName?: unknown;
  farmerPhone?: unknown;
  shipPin?: unknown;
  shipAddress?: unknown;
}): string[] {
  const missing: string[] = [];
  if (!String(input.farmerName ?? "").trim()) missing.push("Farmer Name");
  const phone = String(input.farmerPhone ?? "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(phone)) missing.push("Mobile Number");
  if (input.shipAddress !== undefined && String(input.shipAddress ?? "").trim().length < 5) missing.push("Address");
  if (String(input.shipPin ?? "").replace(/\D/g, "").length !== 6) missing.push("PIN code");
  return missing;
}
