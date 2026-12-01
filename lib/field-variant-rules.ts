/**
 * Sizes of one product (Raja, Demo Day 1 Dec 2026): products that are pack sizes of the same
 * thing are grouped, and the app shows one card with size buttons, smallest first.
 * Pure rules shared by the dashboard, the app API and tests (lib/field-variant-rules.test.ts).
 */

const UNIT_ALIASES: Array<[RegExp, string, number]> = [
  // [pattern, shown as, multiplier to grams or millilitres]
  [/^(KG|KGS|KILO|KILOS)$/, "kg", 1000],
  [/^(G|GM|GMS|GR|GRM|GRMS|GRAM|GRAMS)$/, "g", 1],
  [/^(MG)$/, "mg", 0.001],
  [/^(L|LT|LTR|LTRS|LITRE|LITRES|LITER|LITERS)$/, "L", 1000],
  [/^(ML|MLS)$/, "ml", 1],
  [/^(NOS|NO|PCS|PC|PIECES?)$/, "pcs", 1],
  [/^(M|MTR|MTRS|METRE|METRES|METER|METERS)$/, "m", 100],
  [/^(CM)$/, "cm", 1],
  [/^(FT|FEET|FOOT)$/, "ft", 30.48],
  [/^(INCH|INCHES|IN)$/, "inch", 2.54],
];

const QTY_UNIT = /(\d+(?:\.\d+)?)\s*(KGS?|KILOS?|GMS?|GRMS?|GRAMS?|GR|G|MG|LTRS?|LITRES?|LITERS?|LT|L|MLS?|NOS?|PCS?|PIECES?|MTRS?|METRES?|METERS?|M|CM|FEET|FT|FOOT|INCH(?:ES)?)\b/i;

function unitOf(raw: string) {
  const upper = raw.toUpperCase();
  return UNIT_ALIASES.find(([re]) => re.test(upper)) ?? null;
}

/** The first "amount + unit" in a product name, tidied (e.g. "VS BHENDI 50GRM" → "50 g"). */
export function packValueFromName(name: string) {
  const match = String(name || "").match(QTY_UNIT);
  if (!match) return "";
  const unit = unitOf(match[2]);
  return unit ? `${Number(match[1])} ${unit[1]}` : "";
}

/** A number to sort sizes by (grams, millilitres, centimetres…); null when it has no amount. */
export function sizeRank(value: string | null | undefined): number | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const match = text.match(QTY_UNIT);
  if (match) {
    const unit = unitOf(match[2]);
    if (unit) return Number(match[1]) * unit[2];
  }
  const plain = text.match(/(\d+(?:\.\d+)?)/);
  return plain ? Number(plain[1]) : null;
}

export type VariantMemberIn = { productId: number; value1: string; value2?: string | null; sortOrder?: number };

/** Smallest first by the first choice, then the second, then the order set on the dashboard. */
export function sortVariantMembers<T extends VariantMemberIn>(members: T[]): T[] {
  const cmp = (a: string | null | undefined, b: string | null | undefined) => {
    const ra = sizeRank(a);
    const rb = sizeRank(b);
    if (ra != null && rb != null && ra !== rb) return ra - rb;
    if (ra != null && rb == null) return -1;
    if (ra == null && rb != null) return 1;
    return String(a ?? "").localeCompare(String(b ?? ""), "en", { numeric: true });
  };
  return [...members].sort(
    (a, b) => cmp(a.value1, b.value1) || cmp(a.value2, b.value2) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.productId - b.productId
  );
}

export type VariantGroupInput = {
  title?: unknown;
  option1Name?: unknown;
  option2Name?: unknown;
  members?: unknown;
};

export type VariantGroupForm = {
  title: string;
  option1Name: string;
  option2Name: string | null;
  members: Array<{ productId: number; value1: string; value2: string | null; sortOrder: number }>;
};

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Checks what the dashboard sends. Returns the clean group or the problems. */
export function checkVariantGroup(input: VariantGroupInput): { value: VariantGroupForm | null; errors: string[] } {
  const errors: string[] = [];
  const title = clean(input.title, 80);
  if (!title) errors.push("Add the name shown in the app.");
  const option1Name = clean(input.option1Name, 30) || "Pack size";
  const option2Name = clean(input.option2Name, 30) || null;
  const raw = Array.isArray(input.members) ? (input.members as Array<Record<string, unknown>>) : [];
  const seen = new Set<number>();
  const members: VariantGroupForm["members"] = [];
  raw.forEach((m, i) => {
    const productId = Number(m?.productId);
    if (!Number.isInteger(productId) || productId <= 0 || seen.has(productId)) return;
    seen.add(productId);
    members.push({
      productId,
      value1: clean(m.value1, 30),
      value2: option2Name ? clean(m.value2, 30) || null : null,
      sortOrder: i,
    });
  });
  if (members.length < 2) errors.push("Add at least two products.");
  if (members.some((m) => !m.value1)) errors.push(`Fill in “${option1Name}” for every product.`);
  if (option2Name && members.some((m) => !m.value2)) errors.push(`Fill in “${option2Name}” for every product.`);
  const combos = new Set(members.map((m) => `${m.value1.toLowerCase()}|${(m.value2 ?? "").toLowerCase()}`));
  if (combos.size !== members.length) errors.push("Two products have the same size. Each product needs its own.");
  if (members.length > 12) errors.push("A group can have up to 12 sizes.");
  if (errors.length) return { value: null, errors };
  return { value: { title, option1Name, option2Name, members }, errors: [] };
}
