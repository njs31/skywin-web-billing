import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { latestUpdatePath, loadLatestUpdate, manifestId, multipartUpdateBody, readUpdateRequest } from "./app-updates";

const headers = (h: Record<string, string>) => new Headers(h);
const none = new URLSearchParams();
const id = "0b9e8f8e-1c2d-4e5f-8a9b-0c1d2e3f4a5b";

test("reads the phone's platform, runtime and channel", () => {
  const req = readUpdateRequest(
    headers({ "expo-platform": "android", "expo-runtime-version": "5853d9dc0a", "expo-channel-name": "production", "expo-current-update-id": id.toUpperCase() }),
    none
  );
  assert.deepEqual(req, { platform: "android", runtimeVersion: "5853d9dc0a", channel: "production", currentUpdateId: id });
});

test("defaults to production and accepts the query string", () => {
  const req = readUpdateRequest(headers({}), new URLSearchParams("platform=ios&runtime-version=1.0.2"));
  assert.deepEqual(req, { platform: "ios", runtimeVersion: "1.0.2", channel: "production", currentUpdateId: null });
});

test("refuses anything that could reach outside the updates folder", () => {
  const bad: Record<string, string>[] = [
    { "expo-platform": "web", "expo-runtime-version": "1" },
    { "expo-platform": "ios", "expo-runtime-version": "../../etc" },
    { "expo-platform": "ios", "expo-runtime-version": "a/b" },
    { "expo-platform": "ios", "expo-runtime-version": "" },
    { "expo-platform": "ios", "expo-runtime-version": "1", "expo-channel-name": "../x" },
  ];
  for (const h of bad) assert.ok("error" in readUpdateRequest(headers(h), none), JSON.stringify(h));
  const ok = readUpdateRequest(headers({ "expo-platform": "ios", "expo-runtime-version": "abc" }), none);
  assert.ok(!("error" in ok));
  if (!("error" in ok)) assert.equal(latestUpdatePath("/u", ok), "/u/manifests/production/ios/abc/latest.json");
});

test("a bad current-update id is ignored, not trusted", () => {
  const req = readUpdateRequest(headers({ "expo-platform": "ios", "expo-runtime-version": "1", "expo-current-update-id": "nope" }), none);
  assert.ok(!("error" in req) && req.currentUpdateId === null);
});

test("loads the latest update, or null when none is published", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "app-updates-"));
  const req = { platform: "android" as const, runtimeVersion: "rt1", channel: "production", currentUpdateId: null };
  assert.equal(await loadLatestUpdate(dir, req), null);
  const manifest = JSON.stringify({ id, createdAt: "2026-11-23T00:00:00.000Z" });
  await mkdir(path.dirname(latestUpdatePath(dir, req)), { recursive: true });
  await writeFile(latestUpdatePath(dir, req), JSON.stringify({ manifest, signature: 'sig="abc", keyid="main"' }));
  const update = await loadLatestUpdate(dir, req);
  assert.equal(update?.manifest, manifest);
  assert.equal(manifestId(update!.manifest), id);
});

test("multipart body keeps the signed manifest byte for byte", () => {
  const manifest = '{"id":"x","b":"தமிழ்"}';
  const body = multipartUpdateBody({ manifest, signature: 'sig="abc", keyid="main"' }, "BOUND");
  assert.match(body, /^--BOUND\r\ncontent-disposition: form-data; name="manifest"\r\n/);
  assert.ok(body.includes('expo-signature: sig="abc", keyid="main"\r\n\r\n' + manifest + "\r\n--BOUND\r\n"));
  assert.ok(body.includes('name="extensions"'));
  assert.ok(body.endsWith("--BOUND--\r\n"));
  assert.ok(!multipartUpdateBody({ manifest, signature: null }, "B").includes("expo-signature"));
});
