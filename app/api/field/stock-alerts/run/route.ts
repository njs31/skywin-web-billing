import { NextRequest, NextResponse } from "next/server";
import { cronSecretOk } from "@/lib/field-stock-alert-rules";
import { sendBackInStockAlerts } from "@/lib/field-stock-alerts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Sends due "back in stock" pushes. Called every 10 minutes by a crontab on the server with
 * the header x-cron-secret: $FIELD_CRON_SECRET. Without a matching secret it does nothing.
 */
export async function POST(req: NextRequest) {
  if (!cronSecretOk(req.headers.get("x-cron-secret"), process.env.FIELD_CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await sendBackInStockAlerts();
    if (result.sent) console.info("[field/stock-alerts] sent", result);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[field/stock-alerts] run failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Run failed" }, { status: 500 });
  }
}
