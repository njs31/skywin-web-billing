/**
 * Crop Calendar in the Field app, managed on the Field dashboard (Raja, 3 Dec 2026).
 * Crops → stages → pests and diseases (English and Tamil, with photos), plus each crop's
 * Spray guide (sections → problems → chemicals → brands). Pure rules shared by the dashboard,
 * the server and tests (lib/field-crop-calendar-rules.test.ts).
 */

/** Who may change the crop calendar: admins and managers (same as banners). */
export function canManageCropCalendar(role: string | null | undefined) {
  return role === "admin" || role === "manager";
}

// ---- Stored shapes ---------------------------------------------------------------------------

export type CropPest = {
  en: string;
  ta: string;
  bodyEn: string[];
  bodyTa: string[];
  image: string | null;
  /** false = kept on the dashboard but not shown in the app. */
  active: boolean;
};

export type SprayBrand = { company: string; name: string; productIds: number[] };
export type SprayChemical = { name: string; dose: string; note: string; brands: SprayBrand[] };
export type SprayProblem = { name: string; symptoms: string; stage: string; chemicals: SprayChemical[] };
export type SpraySection = { id: string; title: string; problems: SprayProblem[] };

// ---- Inputs from the dashboard -----------------------------------------------------------------

export type CropInput = { nameEn: string; nameTa: string; image: string | null; active: boolean };

export type StageInput = {
  nameEn: string;
  nameTa: string;
  windowEn: string;
  windowTa: string;
  bodyEn: string[] | string;
  bodyTa: string[] | string;
  image: string | null;
  pestsTitleEn: string;
  pestsTitleTa: string;
  active: boolean;
  pests: Array<Partial<Omit<CropPest, "bodyEn" | "bodyTa">> & { bodyEn?: string[] | string; bodyTa?: string[] | string }>;
};

const MAX = { name: 120, window: 200, title: 160, line: 2000, lines: 60, pests: 60 };

/** One line of text: spaces collapsed, trimmed, cut to `max`. */
export function cleanText(value: unknown, max: number) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Points shown one per line: accepts a list or text with one point per line; blank lines dropped. */
export function cleanLines(value: unknown): string[] {
  const list = Array.isArray(value) ? value : String(value ?? "").split(/\r?\n/);
  return list
    .map((line) => cleanText(line, MAX.line))
    .filter(Boolean)
    .slice(0, MAX.lines);
}

/** Lower-case address part made from a name, e.g. "Black Gram" → "black-gram". */
export function slugify(name: string) {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || "item";
}

/** `base`, or `base-2`, `base-3`… when it is already used. */
export function uniqueSlug(base: string, used: Iterable<string>) {
  const taken = new Set(used);
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Photos that were on the CDN before the dashboard (kept as they are until replaced). */
const CDN_IMAGE = /^https:\/\/skywin\.qwicksapp\.com\/cdn\/crop-calendar\/[A-Za-z0-9/_.-]+\.(jpe?g|png|webp)$/;

/**
 * A photo address the app may show: one uploaded on the dashboard (`cleanUpload`, which throws
 * for anything else), or one of the original crop-calendar photos on our CDN. Empty → null.
 */
export function cleanCropImage(uri: unknown, cleanUpload: (uri: string) => string | null): string | null {
  const raw = String(uri ?? "").trim();
  if (!raw) return null;
  if (CDN_IMAGE.test(raw) && !raw.includes("..")) return raw;
  try {
    return cleanUpload(raw);
  } catch {
    throw new Error("Upload the photo from this page.");
  }
}

export function checkCrop(input: CropInput, cleanUpload: (uri: string) => string | null) {
  const errors: string[] = [];
  const nameEn = cleanText(input.nameEn, MAX.name);
  if (!nameEn) errors.push("Enter the crop name in English.");
  let image: string | null = null;
  try {
    image = cleanCropImage(input.image, cleanUpload);
  } catch (err) {
    errors.push((err as Error).message);
  }
  return {
    value: { nameEn, nameTa: cleanText(input.nameTa, MAX.name), image, active: input.active !== false },
    errors,
  };
}

export function checkStage(input: StageInput, cleanUpload: (uri: string) => string | null) {
  const errors: string[] = [];
  const nameEn = cleanText(input.nameEn, MAX.name);
  if (!nameEn) errors.push("Enter the stage name in English.");
  const photo = (uri: unknown, what: string) => {
    try {
      return cleanCropImage(uri, cleanUpload);
    } catch {
      errors.push(`Upload the photo for ${what} from this page.`);
      return null;
    }
  };
  const image = photo(input.image, "this stage");
  const rawPests = Array.isArray(input.pests) ? input.pests.slice(0, MAX.pests) : [];
  const pests: CropPest[] = rawPests.map((p, i) => {
    const en = cleanText(p.en, MAX.name);
    if (!en) errors.push(`Enter the English name of pest / disease ${i + 1}.`);
    return {
      en,
      ta: cleanText(p.ta, MAX.name),
      bodyEn: cleanLines(p.bodyEn),
      bodyTa: cleanLines(p.bodyTa),
      image: photo(p.image, en || `pest / disease ${i + 1}`),
      active: p.active !== false,
    };
  });
  return {
    value: {
      nameEn,
      nameTa: cleanText(input.nameTa, MAX.name),
      windowEn: cleanText(input.windowEn, MAX.window),
      windowTa: cleanText(input.windowTa, MAX.window),
      bodyEn: cleanLines(input.bodyEn),
      bodyTa: cleanLines(input.bodyTa),
      image,
      pestsTitleEn: cleanText(input.pestsTitleEn, MAX.title),
      pestsTitleTa: cleanText(input.pestsTitleTa, MAX.title),
      active: input.active !== false,
      pests,
    },
    errors,
  };
}

const positiveIds = (value: unknown) =>
  [...new Set((Array.isArray(value) ? value : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 20);

/** Checks a crop's whole Spray guide. Blank rows are errors, so nothing is dropped silently. */
export function checkSprayGuide(input: unknown) {
  const errors: string[] = [];
  const sections: SpraySection[] = [];
  const list = Array.isArray(input) ? input.slice(0, 20) : [];
  const ids = new Set<string>();
  list.forEach((rawSection: Partial<SpraySection>, si) => {
    const title = cleanText(rawSection?.title, MAX.title);
    const where = title || `section ${si + 1}`;
    if (!title) errors.push(`Enter a title for section ${si + 1}.`);
    const id = uniqueSlug(cleanText(rawSection?.id, 40) || slugify(title), ids);
    ids.add(id);
    const problems: SprayProblem[] = (Array.isArray(rawSection?.problems) ? rawSection.problems.slice(0, 100) : []).map(
      (rawProblem: Partial<SprayProblem>, pi) => {
        const name = cleanText(rawProblem?.name, MAX.name);
        if (!name) errors.push(`Enter the name of problem ${pi + 1} in ${where}.`);
        const chemicals: SprayChemical[] = (Array.isArray(rawProblem?.chemicals) ? rawProblem.chemicals.slice(0, 40) : []).map(
          (rawChemical: Partial<SprayChemical>, ci) => {
            const chemName = cleanText(rawChemical?.name, MAX.name);
            const brands: SprayBrand[] = (Array.isArray(rawChemical?.brands) ? rawChemical.brands.slice(0, 40) : []).map(
              (rawBrand: Partial<SprayBrand>, bi) => {
                const brandName = cleanText(rawBrand?.name, MAX.name);
                if (!brandName) errors.push(`Enter the name of brand ${bi + 1} for ${chemName || `chemical ${ci + 1}`} in ${where}.`);
                return { company: cleanText(rawBrand?.company, MAX.name), name: brandName, productIds: positiveIds(rawBrand?.productIds) };
              }
            );
            // A chemical may be left unnamed when it only lists brands (as in today's Paddy weeds chart).
            if (!chemName && !brands.length) {
              errors.push(`Enter the name of chemical ${ci + 1} for ${name || `problem ${pi + 1}`} in ${where}, or add a brand.`);
            }
            return { name: chemName, dose: cleanText(rawChemical?.dose, MAX.name), note: cleanText(rawChemical?.note, MAX.line), brands };
          }
        );
        return { name, symptoms: cleanText(rawProblem?.symptoms, MAX.line), stage: cleanText(rawProblem?.stage, MAX.window), chemicals };
      }
    );
    sections.push({ id, title, problems });
  });
  return { value: sections, errors };
}

// ---- What the app receives ---------------------------------------------------------------------

/** Field names match the app's types (src/crop-calendar.ts, crop-calendar-stages.ts, spray-guide.ts). */
export type AppCropStage = {
  id: string;
  en: string;
  ta: string;
  windowEn: string;
  windowTa: string;
  bodyEn: string[];
  bodyTa: string[];
  image: string | null;
  pestsTitleEn: string;
  pestsTitleTa: string;
  pests: Array<{ en: string; ta: string; bodyEn: string[]; bodyTa: string[]; image: string | null }>;
};

export type AppSprayGuide = {
  name: string;
  sections: Array<{
    id: string;
    title: string;
    problems: Array<{
      name: string;
      symptoms: string;
      stage: string;
      chemicals: Array<{ name: string; dose: string; note?: string; brands: Array<{ company: string; name: string; productIds?: number[] }> }>;
    }>;
  }>;
};

export type AppCrop = { id: string; en: string; ta: string; image: string | null; stages: AppCropStage[]; sprayGuide: AppSprayGuide | null };

/** The app's copy of a stage: hidden pests left out. */
export function appStage(stage: {
  key: string;
  nameEn: string;
  nameTa: string;
  windowEn: string;
  windowTa: string;
  bodyEn: string[];
  bodyTa: string[];
  imageUrl: string | null;
  pestsTitleEn: string;
  pestsTitleTa: string;
  pests: CropPest[];
}): AppCropStage {
  return {
    id: stage.key,
    en: stage.nameEn,
    ta: stage.nameTa,
    windowEn: stage.windowEn,
    windowTa: stage.windowTa,
    bodyEn: stage.bodyEn ?? [],
    bodyTa: stage.bodyTa ?? [],
    image: stage.imageUrl || null,
    pestsTitleEn: stage.pestsTitleEn,
    pestsTitleTa: stage.pestsTitleTa,
    pests: (stage.pests ?? [])
      .filter((p) => p.active !== false)
      .map((p) => ({ en: p.en, ta: p.ta, bodyEn: p.bodyEn ?? [], bodyTa: p.bodyTa ?? [], image: p.image || null })),
  };
}

/** The app's copy of a Spray guide (null when the crop has none). Same shape as recommendations.json. */
export function appSprayGuide(cropName: string, sections: SpraySection[] | null | undefined): AppSprayGuide | null {
  if (!sections?.length) return null;
  return {
    name: cropName,
    sections: sections.map((s) => ({
      id: s.id,
      title: s.title,
      problems: s.problems.map((p) => ({
        name: p.name,
        symptoms: p.symptoms,
        stage: p.stage,
        chemicals: p.chemicals.map((c) => ({
          name: c.name,
          dose: c.dose,
          ...(c.note ? { note: c.note } : {}),
          brands: c.brands.map((b) => ({ company: b.company, name: b.name, ...(b.productIds.length ? { productIds: b.productIds } : {}) })),
        })),
      })),
    })),
  };
}
