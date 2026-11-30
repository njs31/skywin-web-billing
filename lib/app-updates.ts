/**
 * Our own server for the Field app's over-the-air updates (the expo-updates protocol, version 1),
 * so app updates no longer go through expo.dev.
 *
 * The update files are published from the developer's Mac by `npm run ota` in the app repo:
 * - The JS bundle and images go to /var/www/cdn/app-updates/assets/ (served by nginx at /cdn/...).
 * - Each update's manifest goes to manifests/<channel>/<platform>/<runtime>/latest.json, already
 *   signed on the Mac. This server only hands those bytes to the phone; it never holds the
 *   signing key, so even someone who took over this server could not push code to phones.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";

export type UpdateRequest = {
  platform: "ios" | "android";
  runtimeVersion: string;
  channel: string;
  currentUpdateId: string | null;
};

/** What `npm run ota` writes for each update. */
export type StoredUpdate = {
  /** The manifest JSON exactly as it was signed. Sent byte for byte. */
  manifest: string;
  /** Value for the manifest part's `expo-signature` header, e.g. sig="…", keyid="main". */
  signature: string | null;
};

const RUNTIME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const CHANNEL = /^[a-z0-9][a-z0-9-]{0,39}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reads what the phone is asking for. Phones send headers; the query string is accepted too so
 * the endpoint can be checked from a browser. Returns an error message for a bad request.
 */
export function readUpdateRequest(
  headers: { get(name: string): string | null },
  query: URLSearchParams
): UpdateRequest | { error: string } {
  const platform = (headers.get("expo-platform") ?? query.get("platform") ?? "").toLowerCase();
  if (platform !== "ios" && platform !== "android") return { error: "Unsupported platform. Expected ios or android." };
  const runtimeVersion = headers.get("expo-runtime-version") ?? query.get("runtime-version") ?? "";
  if (!RUNTIME.test(runtimeVersion)) return { error: "Missing or invalid runtime version." };
  const channel = (headers.get("expo-channel-name") ?? query.get("channel") ?? "production").toLowerCase();
  if (!CHANNEL.test(channel)) return { error: "Invalid channel." };
  const current = headers.get("expo-current-update-id");
  return { platform, runtimeVersion, channel, currentUpdateId: current && UUID.test(current) ? current.toLowerCase() : null };
}

/** Where the latest update for this request lives under the updates folder. */
export function latestUpdatePath(dir: string, req: UpdateRequest) {
  // Every part was checked against a strict pattern above, so nothing can climb out of `dir`.
  return path.join(dir, "manifests", req.channel, req.platform, req.runtimeVersion, "latest.json");
}

/** The latest update for this phone, or null when none has been published for its build. */
export async function loadLatestUpdate(dir: string, req: UpdateRequest): Promise<StoredUpdate | null> {
  let raw: string;
  try {
    raw = await readFile(latestUpdatePath(dir, req), "utf8");
  } catch {
    return null;
  }
  const parsed = JSON.parse(raw) as Partial<StoredUpdate>;
  if (typeof parsed.manifest !== "string") throw new Error("Stored update has no manifest");
  return { manifest: parsed.manifest, signature: typeof parsed.signature === "string" ? parsed.signature : null };
}

export function manifestId(manifest: string): string {
  const id = (JSON.parse(manifest) as { id?: unknown }).id;
  if (typeof id !== "string" || !UUID.test(id)) throw new Error("Stored manifest has no valid id");
  return id.toLowerCase();
}

/** Headers every update response carries. */
export const PROTOCOL_HEADERS = {
  "expo-protocol-version": "1",
  "expo-sfv-version": "0",
  "cache-control": "private, max-age=0",
} as const;

/**
 * The multipart/mixed body the expo-updates client expects: a "manifest" part (with its
 * signature) and an "extensions" part.
 */
export function multipartUpdateBody(update: StoredUpdate, boundary: string): string {
  const manifestHeaders = [
    'content-disposition: form-data; name="manifest"',
    "content-type: application/json; charset=utf-8",
    ...(update.signature ? [`expo-signature: ${update.signature}`] : []),
  ];
  const extensions = JSON.stringify({ assetRequestHeaders: {} });
  return [
    `--${boundary}`,
    ...manifestHeaders,
    "",
    update.manifest,
    `--${boundary}`,
    'content-disposition: form-data; name="extensions"',
    "content-type: application/json",
    "",
    extensions,
    `--${boundary}--`,
    "",
  ].join("\r\n");
}
