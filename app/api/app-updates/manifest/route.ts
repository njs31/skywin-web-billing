import { randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import { PROTOCOL_HEADERS, loadLatestUpdate, manifestId, multipartUpdateBody, readUpdateRequest } from "@/lib/app-updates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Folder `npm run ota` publishes to (mounted read-only into the container). */
const UPDATES_DIR = process.env.APP_UPDATES_DIR || "/app-updates";

/**
 * The Field app asks here for its latest over-the-air update on every launch.
 * 204 = nothing new for this phone; otherwise the signed manifest of the latest update.
 */
export async function GET(request: NextRequest) {
  const req = readUpdateRequest(request.headers, request.nextUrl.searchParams);
  if ("error" in req) return Response.json({ error: req.error }, { status: 400, headers: PROTOCOL_HEADERS });

  let update;
  try {
    update = await loadLatestUpdate(UPDATES_DIR, req);
  } catch (err) {
    console.error("[app-updates] unreadable update", req.channel, req.platform, req.runtimeVersion, err);
    return Response.json({ error: "Update unavailable" }, { status: 500, headers: PROTOCOL_HEADERS });
  }
  // No update published for this build, or the phone already runs the latest one.
  if (!update || (req.currentUpdateId && manifestId(update.manifest) === req.currentUpdateId)) {
    return new Response(null, { status: 204, headers: PROTOCOL_HEADERS });
  }

  const boundary = `skywin-${randomBytes(12).toString("hex")}`;
  return new Response(multipartUpdateBody(update, boundary), {
    status: 200,
    headers: { ...PROTOCOL_HEADERS, "content-type": `multipart/mixed; boundary=${boundary}` },
  });
}
