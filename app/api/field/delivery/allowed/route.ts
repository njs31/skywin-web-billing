import { NextRequest } from "next/server";
import { verifyFieldApiKey } from "@/lib/api-auth";
import { fieldJson, fieldOptions } from "@/lib/field-cors";
import { pinBlockedMessage } from "@/lib/field-delivery-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return fieldOptions();
}

/**
 * Whether orders can be placed for a PIN (the dashboard's allowed list). The app checks the
 * farmer's PIN early, so people outside the list see a notice on Home and in the cart and can
 * keep browsing; the payment is refused for these PINs anyway.
 */
export async function GET(req: NextRequest) {
  if (!(await verifyFieldApiKey(req))) return fieldJson({ error: "Unauthorized" }, 401);
  const pin = (req.nextUrl.searchParams.get("pin") || "").replace(/\D/g, "").slice(0, 6);
  if (pin.length !== 6) return fieldJson({ error: "A 6-digit PIN is required." }, 400);
  try {
    const message = await pinBlockedMessage(pin);
    return fieldJson({ pin, allowed: !message, message });
  } catch (err) {
    return fieldJson({ error: err instanceof Error ? err.message : "PIN check failed" }, 500);
  }
}
