import { NextRequest } from "next/server";
import { verifyFieldApiKey } from "@/lib/api-auth";
import { fieldJson, fieldOptions } from "@/lib/field-cors";
import { appCropCalendar } from "@/lib/queries/field-crop-calendar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS() {
  return fieldOptions();
}

/** The app's Crop Calendar: shown crops with their shown stages, pests and Spray guide, in dashboard order. */
export async function GET(req: NextRequest) {
  if (!(await verifyFieldApiKey(req))) {
    return fieldJson({ error: "Unauthorized" }, 401);
  }
  try {
    return fieldJson(await appCropCalendar());
  } catch (err) {
    console.warn("[field/crop-calendar]", err instanceof Error ? err.message : err);
    return fieldJson({ error: "Crop calendar failed" }, 500);
  }
}
