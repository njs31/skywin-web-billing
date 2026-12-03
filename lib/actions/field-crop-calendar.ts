"use server";

import { revalidatePath } from "next/cache";
import { requireFieldAdmin } from "@/lib/actions/auth";
import { recordActivity } from "@/lib/queries/activity-logs";
import { cleanIconUri } from "@/lib/field-icon-url";
import type { MoveDirection } from "@/lib/field-catalog-order";
import {
  canManageCropCalendar,
  checkCrop,
  checkSprayGuide,
  checkStage,
  cleanText,
  type CropInput,
  type StageInput,
} from "@/lib/field-crop-calendar-rules";
import {
  CropCalendarConflict,
  createCrop,
  createStage,
  deleteCrop,
  deleteStage,
  getCrop,
  getStage,
  listCrops,
  moveCrop,
  moveStage,
  saveSprayGuide,
  setCropActive,
  setStageActive,
  updateCrop,
  updateStage,
} from "@/lib/queries/field-crop-calendar";

/** Crop Calendar on the Field dashboard (Raja, 3 Dec 2026). Anyone on the dashboard can look; admins and managers change. */

async function requireCropEditor() {
  const user = await requireFieldAdmin();
  if (!canManageCropCalendar(user.role)) throw new Error("Only admins and managers can change the crop calendar.");
  return { user, name: user.name.trim() || user.phone };
}

async function log(actor: { id: number; name: string }, message: string) {
  await recordActivity({ action: "field.cropCalendar", message, actor }).catch(() => undefined);
}

function refresh(cropId?: number, stageId?: number) {
  revalidatePath("/field/crop-calendar");
  if (cropId) revalidatePath(`/field/crop-calendar/${cropId}`);
  if (cropId && stageId) revalidatePath(`/field/crop-calendar/${cropId}/${stageId}`);
}

function moveDirection(direction: string): MoveDirection {
  if (direction === "up" || direction === "down" || direction === "top" || direction === "bottom") return direction;
  throw new Error("Unknown move.");
}

const id = (value: unknown) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new Error("Something is wrong with this page. Reload it.");
  return n;
};

/** Saves fail with a plain message (a conflict included) instead of a server error page. */
type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
async function attempt<T extends object>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, ...(await fn()) };
  } catch (err) {
    if (err instanceof CropCalendarConflict) return { ok: false, error: err.message };
    return { ok: false, error: err instanceof Error ? err.message : "Could not save. Try again." };
  }
}

// ---- Pages -------------------------------------------------------------------------------------

export async function cropCalendarPage() {
  const user = await requireFieldAdmin();
  return { canEdit: canManageCropCalendar(user.role), crops: await listCrops() };
}

export async function cropEditorPage(cropId: number) {
  const user = await requireFieldAdmin();
  const found = await getCrop(id(cropId));
  return found ? { canEdit: canManageCropCalendar(user.role), ...found } : null;
}

export async function stageEditorPage(cropId: number, stageId: number) {
  const user = await requireFieldAdmin();
  const found = await getStage(id(cropId), id(stageId));
  return found ? { canEdit: canManageCropCalendar(user.role), ...found } : null;
}

// ---- Crops -------------------------------------------------------------------------------------

export async function addCropAction(input: CropInput) {
  return attempt(async () => {
    const { user, name } = await requireCropEditor();
    const { value, errors } = checkCrop(input, (uri) => cleanIconUri(uri));
    if (errors.length) throw new Error(errors.join(" "));
    const cropId = await createCrop(value, name);
    await log({ id: user.id, name }, `${name} added crop "${value.nameEn}" to the crop calendar`);
    refresh();
    return { cropId };
  });
}

export async function saveCropAction(cropId: number, input: CropInput, seen: string) {
  return attempt(async () => {
    const { user, name } = await requireCropEditor();
    const { value, errors } = checkCrop(input, (uri) => cleanIconUri(uri));
    if (errors.length) throw new Error(errors.join(" "));
    const updatedAt = await updateCrop(id(cropId), value, String(seen ?? ""), name);
    await log({ id: user.id, name }, `${name} changed crop "${value.nameEn}" in the crop calendar`);
    refresh(cropId);
    return { updatedAt };
  });
}

export async function setCropShownAction(cropId: number, shown: boolean) {
  return attempt(async () => {
    const { user, name } = await requireCropEditor();
    const crop = await setCropActive(id(cropId), !!shown, name);
    await log({ id: user.id, name }, `${name} ${shown ? "showed" : "hid"} crop "${crop}" in the app`);
    refresh(cropId);
    return {};
  });
}

export async function moveCropAction(cropId: number, direction: string) {
  return attempt(async () => {
    await requireCropEditor();
    await moveCrop(id(cropId), moveDirection(direction));
    refresh();
    return {};
  });
}

export async function deleteCropAction(cropId: number) {
  return attempt(async () => {
    const { user, name } = await requireCropEditor();
    const crop = await deleteCrop(id(cropId));
    if (crop) await log({ id: user.id, name }, `${name} deleted crop "${crop}" (with its stages and Spray guide) from the crop calendar`);
    refresh();
    return {};
  });
}

export async function saveSprayGuideAction(cropId: number, sections: unknown, seen: string) {
  return attempt(async () => {
    const { user, name } = await requireCropEditor();
    const { value, errors } = checkSprayGuide(sections);
    if (errors.length) throw new Error(errors.slice(0, 5).join(" ") + (errors.length > 5 ? ` (+${errors.length - 5} more)` : ""));
    const saved = await saveSprayGuide(id(cropId), value, String(seen ?? ""), name);
    await log({ id: user.id, name }, `${name} changed the Spray guide of "${saved.name}"`);
    refresh(cropId);
    return { sprayUpdatedAt: saved.sprayUpdatedAt, sections: value };
  });
}

// ---- Stages ------------------------------------------------------------------------------------

export async function addStageAction(cropId: number, nameEn: string, nameTa: string) {
  return attempt(async () => {
    const { user, name } = await requireCropEditor();
    const en = cleanText(nameEn, 120);
    if (!en) throw new Error("Enter the stage name in English.");
    const stageId = await createStage(id(cropId), en, cleanText(nameTa, 120), name);
    await log({ id: user.id, name }, `${name} added stage "${en}" to the crop calendar`);
    refresh(cropId);
    return { stageId };
  });
}

export async function saveStageAction(cropId: number, stageId: number, input: StageInput, seen: string) {
  return attempt(async () => {
    const { user, name } = await requireCropEditor();
    const { value, errors } = checkStage(input, (uri) => cleanIconUri(uri));
    if (errors.length) throw new Error(errors.join(" "));
    const updatedAt = await updateStage(id(cropId), id(stageId), value, String(seen ?? ""), name);
    await log({ id: user.id, name }, `${name} changed stage "${value.nameEn}" in the crop calendar`);
    refresh(cropId, stageId);
    return { updatedAt };
  });
}

export async function setStageShownAction(cropId: number, stageId: number, shown: boolean) {
  return attempt(async () => {
    const { user, name } = await requireCropEditor();
    const stage = await setStageActive(id(cropId), id(stageId), !!shown, name);
    await log({ id: user.id, name }, `${name} ${shown ? "showed" : "hid"} stage "${stage}" in the app`);
    refresh(cropId, stageId);
    return {};
  });
}

export async function moveStageAction(cropId: number, stageId: number, direction: string) {
  return attempt(async () => {
    await requireCropEditor();
    await moveStage(id(cropId), id(stageId), moveDirection(direction));
    refresh(cropId);
    return {};
  });
}

export async function deleteStageAction(cropId: number, stageId: number) {
  return attempt(async () => {
    const { user, name } = await requireCropEditor();
    const stage = await deleteStage(id(cropId), id(stageId));
    if (stage) await log({ id: user.id, name }, `${name} deleted stage "${stage}" from the crop calendar`);
    refresh(cropId);
    return {};
  });
}

// ---- Tamil -------------------------------------------------------------------------------------

/** Google translation of English texts into Tamil for the "Fill Tamil" buttons (nothing is saved). */
export async function translateCropTextAction(texts: string[]) {
  return attempt(async () => {
    await requireCropEditor();
    const list = (Array.isArray(texts) ? texts : []).slice(0, 200).map((t) => String(t ?? "").slice(0, 4000));
    if (!list.some((t) => t.trim())) return { ta: list.map(() => "") };
    const { translateEnglishToTamil } = await import("@/lib/google-translate");
    const out: string[] = [];
    for (let i = 0; i < list.length; i += 100) out.push(...(await translateEnglishToTamil(list.slice(i, i + 100))));
    return { ta: list.map((t, i) => (t.trim() ? out[i] ?? "" : "")) };
  });
}
