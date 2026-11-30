import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import sharp from "sharp";
import { db } from "@/db";
import { fieldMedia } from "@/db/schema";

export const runtime = "nodejs";

/** Widths the app asks for (`?w=`): list thumbnails and cards. Anything else gets the original. */
const WIDTHS = new Set([160, 320, 480, 640, 960]);

/** Resized copies made this run, so a popular product photo is only resized once. */
const resized = new Map<string, Buffer>();
const MAX_CACHED = 400;

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const width = Number(req.nextUrl.searchParams.get("w") || "");
  const wantSmall = WIDTHS.has(width);
  const cacheKey = `${id}:${width}`;
  const headers = {
    "Cache-Control": "public, max-age=31536000, immutable",
    "Access-Control-Allow-Origin": "*",
  };
  if (wantSmall && resized.has(cacheKey)) {
    return new Response(new Uint8Array(resized.get(cacheKey)!), { headers: { ...headers, "Content-Type": "image/webp" } });
  }
  const [row] = await db
    .select({ mime: fieldMedia.mime, data: fieldMedia.data })
    .from(fieldMedia)
    .where(eq(fieldMedia.id, id))
    .limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  // A small WebP for phones on mobile data: a 385 KB photo becomes roughly 15-30 KB.
  if (wantSmall && row.mime.startsWith("image/") && row.mime !== "image/svg+xml") {
    try {
      const out = await sharp(Buffer.from(row.data))
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 74 })
        .toBuffer();
      if (resized.size >= MAX_CACHED) resized.delete(resized.keys().next().value as string);
      resized.set(cacheKey, out);
      return new Response(new Uint8Array(out), { headers: { ...headers, "Content-Type": "image/webp" } });
    } catch {
      /* fall through to the original */
    }
  }
  return new Response(new Uint8Array(row.data), { headers: { ...headers, "Content-Type": row.mime } });
}
