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
  /** Which Spray guide entry the app shows when this pest is tapped. Missing = automatic (by name). */
  spray?: SprayLink;
};

/**
 * auto: the Spray guide entry with the same name (see `resolvePestSpray`); none: no entry;
 * pick: a chosen entry, or a whole section when `problem` is null (e.g. every Weeds entry).
 */
export type SprayLink = { mode: "auto" } | { mode: "none" } | { mode: "pick"; section: string; problem: string | null };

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
      ...withSprayLink(p.spray),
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

// ---- Pests ↔ Spray guide ------------------------------------------------------------------------

/** A link as sent by the dashboard, tidied. Anything unexpected counts as automatic. */
export function cleanSprayLink(value: unknown): SprayLink {
  const raw = (value ?? {}) as { mode?: unknown; section?: unknown; problem?: unknown };
  if (raw.mode === "none") return { mode: "none" };
  if (raw.mode === "pick") {
    const section = cleanText(raw.section, 40);
    const problem = raw.problem == null ? null : cleanText(raw.problem, MAX.name);
    if (section && problem !== "") return { mode: "pick", section, problem };
  }
  return { mode: "auto" };
}

/** Stored only when it isn't automatic, so untouched pests keep their old shape. */
const withSprayLink = (value: unknown): { spray?: SprayLink } => {
  const spray = cleanSprayLink(value);
  return spray.mode === "auto" ? {} : { spray };
};

/**
 * The part of a name used to match pests with Spray guide entries: lower case, letters and digits
 * only, text in brackets and a final "s" dropped. "Brown Plant Hopper (BPH)" → "brownplanthopper",
 * "White fly" → "whitefly", "Green Leaf Hoppers" → "greenleafhopper".
 */
export function sprayKey(name: string) {
  const key = String(name ?? "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, "");
  return key.length > 3 && key.endsWith("s") ? key.slice(0, -1) : key;
}

/** Names the stages and the Spray guides use for the same pest. */
const SAME_PEST = [
  ["jassid", "leafhopper"],
  ["gundhybug", "gundhibug", "gandhibug", "earheadbug"],
  ["bollworm", "americanbollworm"],
];

function pestKeys(name: string) {
  const key = sprayKey(name);
  if (!key) return [];
  return SAME_PEST.find((group) => group.includes(key)) ?? [key];
}

/** A Spray guide entry, or a whole section when `problem` is null. */
export type SprayRef = { section: SpraySection; problem: SprayProblem | null };

/**
 * What a pest shows from its crop's Spray guide. Automatic: the first entry with the same name
 * (or a known other name), else a section with that name ("Weeds" → every Weeds entry).
 * `broken`: the chosen entry or section was renamed or deleted.
 */
export function resolvePestSpray(
  pest: { en: string; spray?: SprayLink | null },
  sections: SpraySection[] | null | undefined
): { ref: SprayRef | null; auto: boolean; broken: boolean } {
  const list = sections ?? [];
  const link = cleanSprayLink(pest.spray);
  if (link.mode === "none") return { ref: null, auto: false, broken: false };
  if (link.mode === "pick") {
    const section = list.find((s) => s.id === link.section);
    if (!section) return { ref: null, auto: false, broken: true };
    if (link.problem === null) return { ref: { section, problem: null }, auto: false, broken: false };
    const wanted = link.problem.trim().toLowerCase();
    const problem = section.problems.find((p) => p.name.trim().toLowerCase() === wanted);
    return problem ? { ref: { section, problem }, auto: false, broken: false } : { ref: null, auto: false, broken: true };
  }
  const keys = pestKeys(pest.en);
  if (!keys.length) return { ref: null, auto: true, broken: false };
  for (const section of list) {
    const problem = section.problems.find((p) => keys.includes(sprayKey(p.name)));
    if (problem) return { ref: { section, problem }, auto: true, broken: false };
  }
  const section = list.find((s) => keys.includes(sprayKey(s.id)) || keys.includes(sprayKey(s.title)));
  return { ref: section ? { section, problem: null } : null, auto: true, broken: false };
}

/** The entries a link shows; entries without any chemical are left out (nothing to spray). */
export function sprayProblemsOf(ref: SprayRef | null): SprayProblem[] {
  if (!ref) return [];
  return (ref.problem ? [ref.problem] : ref.section.problems).filter((p) => p.chemicals.length > 0);
}

/** Key for one Spray guide entry in `sprayUses`. */
export const sprayUseKey = (sectionId: string, problemName: string) => `${sectionId}|${problemName.trim().toLowerCase()}`;

/**
 * For each Spray guide entry, where the app shows it: "Nursery › Thrips" for every shown stage
 * and shown pest linked to it. Entries missing from the result aren't shown in the app.
 */
export function sprayUses(
  stages: Array<{ nameEn: string; active: boolean; pests: CropPest[] | null }>,
  sections: SpraySection[] | null | undefined
): Record<string, string[]> {
  const uses: Record<string, string[]> = {};
  for (const stage of stages) {
    if (!stage.active) continue;
    for (const pest of stage.pests ?? []) {
      if (pest.active === false) continue;
      const { ref } = resolvePestSpray(pest, sections);
      if (!ref) continue;
      for (const problem of sprayProblemsOf(ref)) {
        const key = sprayUseKey(ref.section.id, problem.name);
        (uses[key] ??= []).push(`${stage.nameEn} › ${pest.en}`);
      }
    }
  }
  return uses;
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
  /** `spray`: what to spray for this pest (from the crop's Spray guide), when there is any. */
  pests: Array<{ en: string; ta: string; bodyEn: string[]; bodyTa: string[]; image: string | null; spray?: AppSprayProblem[] }>;
};

export type AppSprayProblem = {
  name: string;
  symptoms: string;
  stage: string;
  chemicals: Array<{ name: string; dose: string; note?: string; brands: Array<{ company: string; name: string; productIds?: number[] }> }>;
};

export type AppSprayGuide = {
  name: string;
  sections: Array<{
    id: string;
    title: string;
    problems: AppSprayProblem[];
  }>;
};

export type AppCrop = { id: string; en: string; ta: string; image: string | null; stages: AppCropStage[]; sprayGuide: AppSprayGuide | null };

/** The app's copy of a stage: hidden pests left out; each pest carries what to spray for it. */
export function appStage(
  stage: {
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
  },
  sprayGuide?: SpraySection[] | null
): AppCropStage {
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
      .map((p) => {
        const spray = sprayProblemsOf(resolvePestSpray(p, sprayGuide).ref).map(appSprayProblem);
        return { en: p.en, ta: p.ta, bodyEn: p.bodyEn ?? [], bodyTa: p.bodyTa ?? [], image: p.image || null, ...(spray.length ? { spray } : {}) };
      }),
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
      problems: s.problems.map(appSprayProblem),
    })),
  };
}

function appSprayProblem(p: SprayProblem): AppSprayProblem {
  return {
    name: p.name,
    symptoms: p.symptoms,
    stage: p.stage,
    chemicals: p.chemicals.map((c) => ({
      name: c.name,
      dose: c.dose,
      ...(c.note ? { note: c.note } : {}),
      brands: c.brands.map((b) => ({ company: b.company, name: b.name, ...((b.productIds ?? []).length ? { productIds: b.productIds } : {}) })),
    })),
  };
}
