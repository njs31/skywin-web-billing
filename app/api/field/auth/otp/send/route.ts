import { NextRequest } from "next/server";
import { fieldJson, fieldOptions } from "@/lib/field-cors";
import {
  cleanMobile,
  clientIp,
  createOtpChallenge,
  isValidMobile,
  newOtpCode,
  rateRecord,
  rateWait,
  reviewLogin,
  takeRateSlot,
  waitClock,
  type FieldRole,
} from "@/lib/field-auth";
import { fieldStaffForLogin } from "@/lib/field-staff";
import { sendWhatsAppOtp } from "@/lib/services/interakt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const PHONE_MAX = 4;
// Launch day (5 Dec 2026): a hall of officers shares one Wi-Fi address, so the per-network cap is high.
const IP_MAX = 500;

function tooMany(waitMs: number, from: "phone" | "network" = "phone") {
  const retryAfter = Math.max(1, Math.ceil(waitMs / 1000));
  const who = from === "phone" ? "this number" : "this network";
  const res = fieldJson(
    { error: `Too many codes requested for ${who}. Try again in ${waitClock(waitMs)}.`, retryAfter, limit: from },
    429,
  );
  res.headers.set("Retry-After", String(retryAfter));
  return res;
}

export function OPTIONS() {
  return fieldOptions();
}

/**
 * Step 1 of field app sign-in. Sends a WhatsApp code and returns a challenge the app
 * sends back with the code. No app key needed: this is how a phone gets one.
 */
export async function POST(req: NextRequest) {
  let body: { phone?: string; as?: string };
  try {
    body = await req.json();
  } catch {
    return fieldJson({ error: "Invalid request" }, 400);
  }
  const phone = cleanMobile(body.phone);
  const role: FieldRole = body.as === "manager" ? "manager" : body.as === "officer" ? "officer" : "farmer";
  if (!isValidMobile(phone)) {
    return fieldJson({ error: "Wrong number. Please enter the number correctly again." }, 400);
  }
  // Codes per phone number: only codes WhatsApp actually sent count, so a wrong role or an
  // unregistered number does not use up tries. Per network (office Wi-Fi, mobile carriers share
  // addresses) the limit is high and only there to stop one place hammering the server.
  const phoneKey = `otp-send:${phone}`;
  const ipKey = `otp-send-ip:${clientIp(req)}`;
  const phoneWait = rateWait(phoneKey, PHONE_MAX, WINDOW_MS);
  if (phoneWait) return tooMany(phoneWait, "phone");
  const ipWait = rateWait(ipKey, IP_MAX, WINDOW_MS);
  if (ipWait) return tooMany(ipWait, "network");
  rateRecord(ipKey);

  if (role !== "farmer") {
    const staff = await fieldStaffForLogin(phone, role);
    const review = reviewLogin(phone, role);
    if (!staff && !review) {
      return fieldJson({ error: "not_registered", allowed: false }, 403);
    }
  }

  const review = reviewLogin(phone, role);
  if (review) {
    return fieldJson({ challenge: createOtpChallenge(phone, role, review), phone });
  }

  const slot = takeRateSlot(phoneKey, PHONE_MAX, WINDOW_MS);
  if (slot.waitMs) return tooMany(slot.waitMs, "phone");
  const code = newOtpCode();
  const sent = await sendWhatsAppOtp(phone, code);
  if (!sent.success) {
    slot.release();
    return fieldJson({ error: sent.error || "WhatsApp could not send the code. Try again." }, 502);
  }
  return fieldJson({ challenge: createOtpChallenge(phone, role, code), phone });
}
