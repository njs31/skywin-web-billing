import { and, asc, eq, inArray, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { fieldCropStages, fieldCrops, products } from "@/db/schema";
import { movedOrder, type MoveDirection } from "@/lib/field-catalog-order";
import {
  appSprayGuide,
  appStage,
  slugify,
  sprayUses,
  uniqueSlug,
  type AppCrop,
  type CropPest,
  type SpraySection,
} from "@/lib/field-crop-calendar-rules";

/** Thrown when someone else saved the same thing after this page was opened. */
export class CropCalendarConflict extends Error {}

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : "");

// ---- Dashboard reads ---------------------------------------------------------------------------

/** Every crop (shown and hidden) with how many stages and pests it has. */
export async function listCrops() {
  const crops = await db.select().from(fieldCrops).orderBy(asc(fieldCrops.sortOrder), asc(fieldCrops.id));
  const stages = await db
    .select({ cropId: fieldCropStages.cropId, pests: fieldCropStages.pests })
    .from(fieldCropStages);
  return crops.map((c) => {
    const own = stages.filter((s) => s.cropId === c.id);
    return {
      id: c.id,
      slug: c.slug,
      nameEn: c.nameEn,
      nameTa: c.nameTa,
      imageUrl: c.imageUrl,
      active: c.active,
      stageCount: own.length,
      pestCount: own.reduce((n, s) => n + (s.pests?.length ?? 0), 0),
      sprayProblemCount: (c.sprayGuide ?? []).reduce((n, sec) => n + (sec.problems?.length ?? 0), 0),
      updatedAt: iso(c.updatedAt),
      updatedBy: c.updatedBy,
    };
  });
}

export async function getCrop(id: number) {
  const [crop] = await db.select().from(fieldCrops).where(eq(fieldCrops.id, id)).limit(1);
  if (!crop) return null;
  const stages = await db
    .select()
    .from(fieldCropStages)
    .where(eq(fieldCropStages.cropId, id))
    .orderBy(asc(fieldCropStages.sortOrder), asc(fieldCropStages.id));
  const productIds = [
    ...new Set(
      (crop.sprayGuide ?? []).flatMap((s) => s.problems.flatMap((p) => p.chemicals.flatMap((c) => c.brands.flatMap((b) => b.productIds ?? []))))
    ),
  ];
  const names = productIds.length
    ? await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, productIds))
    : [];
  return {
    crop: {
      id: crop.id,
      slug: crop.slug,
      nameEn: crop.nameEn,
      nameTa: crop.nameTa,
      imageUrl: crop.imageUrl,
      active: crop.active,
      updatedAt: iso(crop.updatedAt),
      sprayUpdatedAt: iso(crop.sprayUpdatedAt),
      updatedBy: crop.updatedBy,
      sprayGuide: crop.sprayGuide ?? [],
    },
    stages: stages.map((s) => ({
      id: s.id,
      key: s.key,
      nameEn: s.nameEn,
      nameTa: s.nameTa,
      windowEn: s.windowEn,
      windowTa: s.windowTa,
      imageUrl: s.imageUrl,
      active: s.active,
      pestCount: s.pests?.length ?? 0,
      lineCount: s.bodyEn?.length ?? 0,
    })),
    productNames: Object.fromEntries(names.map((p) => [p.id, p.name])) as Record<number, string>,
    /** Where the app shows each Spray guide entry ("Nursery › Thrips"); see `sprayUseKey`. */
    sprayUses: sprayUses(stages, crop.sprayGuide),
  };
}

export async function getStage(cropId: number, stageId: number) {
  const [row] = await db
    .select({ stage: fieldCropStages, cropName: fieldCrops.nameEn, cropSlug: fieldCrops.slug, sprayGuide: fieldCrops.sprayGuide })
    .from(fieldCropStages)
    .innerJoin(fieldCrops, eq(fieldCrops.id, fieldCropStages.cropId))
    .where(and(eq(fieldCropStages.id, stageId), eq(fieldCropStages.cropId, cropId)))
    .limit(1);
  if (!row) return null;
  const s = row.stage;
  return {
    cropId,
    cropName: row.cropName,
    cropSlug: row.cropSlug,
    /** For each pest's "Spray guide entry" choice. */
    sprayGuide: row.sprayGuide ?? [],
    stage: {
      id: s.id,
      key: s.key,
      nameEn: s.nameEn,
      nameTa: s.nameTa,
      windowEn: s.windowEn,
      windowTa: s.windowTa,
      bodyEn: s.bodyEn ?? [],
      bodyTa: s.bodyTa ?? [],
      imageUrl: s.imageUrl,
      pestsTitleEn: s.pestsTitleEn,
      pestsTitleTa: s.pestsTitleTa,
      pests: s.pests ?? [],
      active: s.active,
      updatedAt: iso(s.updatedAt),
      updatedBy: s.updatedBy,
    },
  };
}

// ---- The app's copy ----------------------------------------------------------------------------

/** Shown crops and shown stages, in dashboard order, in the shape the app reads. */
export async function appCropCalendar(): Promise<{ updated: string; crops: AppCrop[] }> {
  const crops = await db
    .select()
    .from(fieldCrops)
    .where(eq(fieldCrops.active, true))
    .orderBy(asc(fieldCrops.sortOrder), asc(fieldCrops.id));
  const stages = crops.length
    ? await db
        .select()
        .from(fieldCropStages)
        .where(and(eq(fieldCropStages.active, true), inArray(fieldCropStages.cropId, crops.map((c) => c.id))))
        .orderBy(asc(fieldCropStages.sortOrder), asc(fieldCropStages.id))
    : [];
  const [latest] = await db
    .select({
      crops: sql<string | null>`(select max(greatest(updated_at, spray_updated_at)) from field_crops)`,
      stages: max(fieldCropStages.updatedAt),
    })
    .from(fieldCropStages);
  const times = [latest?.crops, latest?.stages].filter(Boolean).map((t) => new Date(String(t)).getTime());
  return {
    updated: times.length ? new Date(Math.max(...times)).toISOString() : "",
    crops: crops.map((c) => ({
      id: c.slug,
      en: c.nameEn,
      ta: c.nameTa,
      image: c.imageUrl || null,
      stages: stages.filter((s) => s.cropId === c.id).map((s) => appStage({ ...s, pests: s.pests ?? [] }, c.sprayGuide)),
      sprayGuide: appSprayGuide(c.nameEn, c.sprayGuide),
    })),
  };
}

// ---- Crops -------------------------------------------------------------------------------------

type CropValue = { nameEn: string; nameTa: string; image: string | null; active: boolean };

export async function createCrop(value: CropValue, by: string) {
  return db.transaction(async (tx) => {
    const existing = await tx.select({ slug: fieldCrops.slug, sortOrder: fieldCrops.sortOrder }).from(fieldCrops);
    const slug = uniqueSlug(slugify(value.nameEn), existing.map((c) => c.slug));
    const sortOrder = existing.reduce((m, c) => Math.max(m, c.sortOrder), -1) + 1;
    const [row] = await tx
      .insert(fieldCrops)
      .values({ slug, nameEn: value.nameEn, nameTa: value.nameTa, imageUrl: value.image, active: value.active, sortOrder, updatedBy: by })
      .returning({ id: fieldCrops.id });
    return row!.id;
  });
}

/** Saves a crop's names, photo and shown switch; refuses when someone else saved it since `seen`. */
export async function updateCrop(id: number, value: CropValue, seen: string, by: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx.select({ updatedAt: fieldCrops.updatedAt }).from(fieldCrops).where(eq(fieldCrops.id, id)).for("update");
    if (!row) throw new Error("This crop no longer exists.");
    if (seen && iso(row.updatedAt) !== seen) throw new CropCalendarConflict("Someone else changed this crop after you opened it. Reload the page and make your change again.");
    const [saved] = await tx
      .update(fieldCrops)
      .set({ nameEn: value.nameEn, nameTa: value.nameTa, imageUrl: value.image, active: value.active, updatedAt: new Date(), updatedBy: by })
      .where(eq(fieldCrops.id, id))
      .returning({ at: fieldCrops.updatedAt });
    return iso(saved?.at);
  });
}

export async function setCropActive(id: number, active: boolean, by: string) {
  const [row] = await db
    .update(fieldCrops)
    .set({ active, updatedBy: by })
    .where(eq(fieldCrops.id, id))
    .returning({ name: fieldCrops.nameEn });
  if (!row) throw new Error("This crop no longer exists.");
  return row.name;
}

export async function deleteCrop(id: number) {
  const [row] = await db.delete(fieldCrops).where(eq(fieldCrops.id, id)).returning({ name: fieldCrops.nameEn });
  return row?.name ?? null;
}

export async function moveCrop(id: number, direction: MoveDirection) {
  const rows = await db.select({ id: fieldCrops.id }).from(fieldCrops).orderBy(asc(fieldCrops.sortOrder), asc(fieldCrops.id));
  const next = movedOrder(rows.map((r) => r.id), id, direction);
  if (!next) return false;
  await db.transaction(async (tx) => {
    for (let i = 0; i < next.length; i++) {
      await tx.update(fieldCrops).set({ sortOrder: i }).where(eq(fieldCrops.id, next[i]!));
    }
  });
  return true;
}

/** Replaces a crop's whole Spray guide; refuses when someone else saved it since `seen`. */
export async function saveSprayGuide(cropId: number, sections: SpraySection[], seen: string, by: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ at: fieldCrops.sprayUpdatedAt, name: fieldCrops.nameEn })
      .from(fieldCrops)
      .where(eq(fieldCrops.id, cropId))
      .for("update");
    if (!row) throw new Error("This crop no longer exists.");
    if (seen && iso(row.at) !== seen) throw new CropCalendarConflict("Someone else changed this Spray guide after you opened it. Reload the page and make your change again.");
    const [saved] = await tx
      .update(fieldCrops)
      .set({ sprayGuide: sections, sprayUpdatedAt: new Date(), updatedBy: by })
      .where(eq(fieldCrops.id, cropId))
      .returning({ at: fieldCrops.sprayUpdatedAt });
    return { name: row.name, sprayUpdatedAt: iso(saved?.at) };
  });
}

// ---- Stages ------------------------------------------------------------------------------------

export type StageValue = {
  nameEn: string;
  nameTa: string;
  windowEn: string;
  windowTa: string;
  bodyEn: string[];
  bodyTa: string[];
  image: string | null;
  pestsTitleEn: string;
  pestsTitleTa: string;
  active: boolean;
  pests: CropPest[];
};

/** A new stage at the end of the crop's list. Its address in the app ("key") is made from its name. */
export async function createStage(cropId: number, nameEn: string, nameTa: string, by: string) {
  return db.transaction(async (tx) => {
    const [crop] = await tx.select({ id: fieldCrops.id }).from(fieldCrops).where(eq(fieldCrops.id, cropId)).for("update");
    if (!crop) throw new Error("This crop no longer exists.");
    const existing = await tx
      .select({ key: fieldCropStages.key, sortOrder: fieldCropStages.sortOrder })
      .from(fieldCropStages)
      .where(eq(fieldCropStages.cropId, cropId));
    const key = uniqueSlug(slugify(nameEn), existing.map((s) => s.key));
    const sortOrder = existing.reduce((m, s) => Math.max(m, s.sortOrder), -1) + 1;
    const [row] = await tx
      .insert(fieldCropStages)
      .values({
        cropId,
        key,
        nameEn,
        nameTa,
        pestsTitleEn: "Major Pests and Diseases",
        pestsTitleTa: "முக்கியப் பூச்சிகள் மற்றும் நோய்கள்",
        sortOrder,
        updatedBy: by,
      })
      .returning({ id: fieldCropStages.id });
    return row!.id;
  });
}

/** Saves everything on a stage, its pests and diseases included; refuses when someone else saved it since `seen`. */
export async function updateStage(cropId: number, stageId: number, value: StageValue, seen: string, by: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ updatedAt: fieldCropStages.updatedAt })
      .from(fieldCropStages)
      .where(and(eq(fieldCropStages.id, stageId), eq(fieldCropStages.cropId, cropId)))
      .for("update");
    if (!row) throw new Error("This stage no longer exists.");
    if (seen && iso(row.updatedAt) !== seen) throw new CropCalendarConflict("Someone else changed this stage after you opened it. Reload the page and make your change again.");
    const [saved] = await tx
      .update(fieldCropStages)
      .set({
        nameEn: value.nameEn,
        nameTa: value.nameTa,
        windowEn: value.windowEn,
        windowTa: value.windowTa,
        bodyEn: value.bodyEn,
        bodyTa: value.bodyTa,
        imageUrl: value.image,
        pestsTitleEn: value.pestsTitleEn,
        pestsTitleTa: value.pestsTitleTa,
        pests: value.pests,
        active: value.active,
        updatedAt: new Date(),
        updatedBy: by,
      })
      .where(eq(fieldCropStages.id, stageId))
      .returning({ at: fieldCropStages.updatedAt });
    return iso(saved?.at);
  });
}

export async function setStageActive(cropId: number, stageId: number, active: boolean, by: string) {
  const [row] = await db
    .update(fieldCropStages)
    .set({ active, updatedBy: by })
    .where(and(eq(fieldCropStages.id, stageId), eq(fieldCropStages.cropId, cropId)))
    .returning({ name: fieldCropStages.nameEn });
  if (!row) throw new Error("This stage no longer exists.");
  return row.name;
}

export async function deleteStage(cropId: number, stageId: number) {
  const [row] = await db
    .delete(fieldCropStages)
    .where(and(eq(fieldCropStages.id, stageId), eq(fieldCropStages.cropId, cropId)))
    .returning({ name: fieldCropStages.nameEn });
  return row?.name ?? null;
}

export async function moveStage(cropId: number, stageId: number, direction: MoveDirection) {
  const rows = await db
    .select({ id: fieldCropStages.id })
    .from(fieldCropStages)
    .where(eq(fieldCropStages.cropId, cropId))
    .orderBy(asc(fieldCropStages.sortOrder), asc(fieldCropStages.id));
  const next = movedOrder(rows.map((r) => r.id), stageId, direction);
  if (!next) return false;
  await db.transaction(async (tx) => {
    for (let i = 0; i < next.length; i++) {
      await tx.update(fieldCropStages).set({ sortOrder: i }).where(eq(fieldCropStages.id, next[i]!));
    }
  });
  return true;
}
