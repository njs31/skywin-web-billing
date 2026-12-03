"use server";

import { revalidatePath } from "next/cache";
import { and, asc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { customers, fieldCategories, fieldDeletionRequests, fieldSubcategories, sales, users } from "@/db/schema";
import { getCurrentUser, requireAdmin, requireFieldAdmin } from "@/lib/actions/auth";
import { refundAmountPaise } from "@/lib/field-order-refund-rules";
import { refundFieldPayment } from "@/lib/field-order-refunds";
import { FIELD_OFFICER_ROLES, roleLabel } from "@/lib/user-roles";
import { createProduct } from "@/lib/queries/products";
import { searchProductBatches } from "@/lib/queries/products";
import {
  assignProductToSubcategory,
  createFieldCategory,
  createFieldSubcategory,
  deleteFieldCategory,
  deleteFieldSubcategory,
  getFieldCatalogTree,
  getFieldCategoryBySlug,
  listProductsByIds,
  moveFieldCategory,
  moveFieldSubcategory,
  moveFieldSubcategoryProduct,
  type MoveDirection,
  setFieldCategoryIconUri,
  setFieldSubcategoryIconUri,
  unassignProductFromSubcategory,
  updateFieldCategory,
  updateFieldSubcategory,
} from "@/lib/queries/field-catalog";
import { recordActivity } from "@/lib/queries/activity-logs";
import { checkFieldPriceInput } from "@/lib/field-price-rules";
import { fieldPrices, setFieldPrice } from "@/lib/field-price";
import {
  countFieldFarmers,
  createFieldFarmer,
  getFieldFarmer,
  listFieldFarmers,
  setFarmerApproval,
  updateFieldFarmer,
  type FieldFarmerApproval,
  type FieldFarmerInput,
} from "@/lib/queries/field-farmers";
import { fieldSaleWhere, listFieldOrders, qwicksSaleWhere } from "@/lib/queries/field-orders";
import { recordOrderCheckpoint } from "@/lib/services/shipping-checkpoints";
import { isDeliveryStep } from "@/lib/order-status";
import { officeLocation, pendingDeliveryStops } from "@/lib/queries/field-route";
import { inIndia, parseLatLng } from "@/lib/route-plan";
import { updateSettings } from "@/lib/settings";
import { broadcastAudienceSize, createBroadcast, listBroadcasts } from "@/lib/field-broadcast";
import type { BroadcastInput } from "@/lib/field-broadcast-rules";
import { cleanIconUri } from "@/lib/field-icon-url";
import { canManageBanners, checkBanner, type BannerInput } from "@/lib/field-banner-rules";
import {
  createFieldBanner,
  deleteFieldBanner,
  listFieldBanners,
  moveFieldBanner,
  setFieldBannerActive,
} from "@/lib/queries/field-banners";
import {
  exportFieldProductRows,
  fieldProductVisibilityCounts,
  setFieldProductAppVisible,
} from "@/lib/queries/field-product-excel";
import { exportFieldFarmerRows, exportFieldOfficerRows } from "@/lib/queries/field-exports";
import {
  deleteFieldRecommendation,
  listRecommendationsForUser,
  saveFieldRecommendation,
  searchRecommendationFarmers,
  searchRecommendationProducts,
} from "@/lib/queries/field-recommendations";
import { RecommendationError, canUseFieldRecommendations } from "@/lib/field-recommendation-access";
import {
  getFieldProductDetail,
  fieldProductCategories,
  fieldProductStats,
  listFieldCatalogProducts,
  listFieldProductsPage,
  upsertFieldProductDetail,
  type FieldProductDetailInput,
} from "@/lib/queries/field-product-details";

function touchField(paths: string[] = []) {
  revalidatePath("/field");
  revalidatePath("/field/catalog");
  revalidatePath("/field/farmers");
  revalidatePath("/field/officers");
  revalidatePath("/field/orders");
  revalidatePath("/field/recommendations");
  for (const path of paths) revalidatePath(path);
}

export async function fieldOverview() {
  await requireFieldAdmin();
  const [catalog, orders, farmers, officerRows, productStats, deletions] = await Promise.all([
    getFieldCatalogTree(),
    listFieldOrders(),
    countFieldFarmers(),
    db
      .select({ access: users.fieldAppAccess })
      .from(users)
      .where(inArray(users.role, [...FIELD_OFFICER_ROLES])),
    fieldProductStats(),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(fieldDeletionRequests)
      .where(eq(fieldDeletionRequests.status, "pending")),
  ]);
  const skuCount = catalog.reduce(
    (sum, category) =>
      sum + category.subs.reduce((inner, sub) => inner + sub.productIds.length, 0),
    0
  );
  return {
    categories: catalog.length,
    subcategories: catalog.reduce((sum, category) => sum + category.subs.length, 0),
    skuCount,
    todayCount: orders.todayCount,
    todayTotal: orders.todayTotal,
    monthCount: orders.monthCount,
    monthTotal: orders.monthTotal,
    farmers,
    officers: officerRows.length,
    officersWithAccess: officerRows.filter((o) => o.access).length,
    productsNeedingDetails: productStats.needsDetails,
    pendingDeletions: Number(deletions[0]?.count ?? 0),
    ordersToDispatch: orders.orders.filter((o) => o.status !== "cancelled" && !o.waybill).length,
    recentOrders: orders.orders.slice(0, 8).map((order) => ({
      id: order.id,
      invoiceNo: order.invoiceNo,
      externalOrderId: order.externalOrderId,
      date: order.date,
      customerName: order.customerName,
      operatorName: order.operatorName,
      grandTotal: order.grandTotal,
      paymentMode: order.paymentMode,
      status: order.status,
      placedGps: order.placedGps,
      waybill: order.waybill,
      stage: order.stage,
    })),
  };
}

export async function fieldCatalogTree() {
  await requireFieldAdmin();
  return getFieldCatalogTree();
}

export async function fieldCategoryPage(slug: string) {
  await requireFieldAdmin();
  const category = await getFieldCategoryBySlug(slug);
  if (!category) return null;
  const productSets = await Promise.all(
    category.subs.map(async (sub) => ({
      subcategoryId: sub.id,
      products: await listProductsByIds(sub.productIds),
    }))
  );
  return { category, productSets };
}

/** Shows or hides a whole category in the app. Its products hide too unless also in a shown category. */
export async function setFieldCategoryHidden(categoryId: number, hidden: boolean) {
  const user = await requireFieldAdmin();
  const [row] = await db
    .update(fieldCategories)
    .set({ hidden })
    .where(eq(fieldCategories.id, categoryId))
    .returning({ title: fieldCategories.title });
  if (!row) throw new Error("Unknown category.");
  const name = user.name.trim() || user.phone;
  await recordActivity({
    action: "field.catalog",
    message: `${name} ${hidden ? "hid" : "showed"} category “${row.title}” in the Field app`,
    entityType: "field_category",
    entityId: categoryId,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  touchField(["/field/products"]);
}

/** Shows or hides one subcategory in the app. Its products hide too unless also in a shown one. */
export async function setFieldSubcategoryHidden(subcategoryId: number, hidden: boolean) {
  const user = await requireFieldAdmin();
  const [row] = await db
    .update(fieldSubcategories)
    .set({ hidden })
    .where(eq(fieldSubcategories.id, subcategoryId))
    .returning({ title: fieldSubcategories.title });
  if (!row) throw new Error("Unknown subcategory.");
  const name = user.name.trim() || user.phone;
  await recordActivity({
    action: "field.catalog",
    message: `${name} ${hidden ? "hid" : "showed"} subcategory “${row.title}” in the Field app`,
    entityType: "field_subcategory",
    entityId: subcategoryId,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  touchField(["/field/products"]);
}

export async function saveFieldCategory(input: {
  id?: number;
  title: string;
  slug?: string;
  queries: string;
  iconKey?: string;
}) {
  await requireFieldAdmin();
  const queries = splitList(input.queries);
  if (input.id) {
    await updateFieldCategory(input.id, {
      title: input.title,
      queries,
      iconKey: input.iconKey,
    });
  } else {
    await createFieldCategory({
      slug: input.slug || input.title,
      title: input.title,
      queries,
      iconKey: input.iconKey || input.title,
    });
  }
  touchField();
}

/** Catalog → category icon. Null removes it. */
export async function setFieldCategoryIcon(id: number, iconUri: string | null) {
  await requireFieldAdmin();
  await setFieldCategoryIconUri(id, cleanIconUri(iconUri));
  touchField();
}

/** Catalog → subcategory icon. Null removes it. */
export async function setFieldSubcategoryIcon(id: number, iconUri: string | null) {
  await requireFieldAdmin();
  await setFieldSubcategoryIconUri(id, cleanIconUri(iconUri));
  touchField();
}

export async function removeFieldCategory(id: number) {
  await requireFieldAdmin();
  await deleteFieldCategory(id);
  touchField();
}

export async function saveFieldSubcategory(input: {
  id?: number;
  categoryId: number;
  title: string;
  slug?: string;
  queries: string;
  matchTerms: string;
  iconKey?: string;
  iconUri?: string;
  iconTint?: boolean;
}) {
  await requireFieldAdmin();
  const queries = splitList(input.queries);
  const matchTerms = splitList(input.matchTerms);
  if (input.id) {
    await updateFieldSubcategory(input.id, {
      title: input.title,
      queries,
      matchTerms,
      iconKey: input.iconKey,
      iconUri: input.iconUri,
      iconTint: input.iconTint,
    });
  } else {
    await createFieldSubcategory({
      categoryId: input.categoryId,
      slug: input.slug || input.title,
      title: input.title,
      queries,
      matchTerms,
      iconKey: input.iconKey,
      iconUri: input.iconUri,
      iconTint: input.iconTint,
    });
  }
  touchField();
}

export async function removeFieldSubcategory(id: number) {
  await requireFieldAdmin();
  await deleteFieldSubcategory(id);
  touchField();
}

export async function searchBillingProducts(q: string) {
  await requireFieldAdmin();
  return searchProductBatches(q, 20, { onlyInStock: false });
}

export async function pinProductToSub(subcategoryId: number, productId: number) {
  await requireFieldAdmin();
  await assignProductToSubcategory(subcategoryId, productId);
  touchField();
}

export async function unpinProductFromSub(subcategoryId: number, productId: number) {
  await requireFieldAdmin();
  await unassignProductFromSubcategory(subcategoryId, productId);
  touchField();
}

export async function createBillingProductForSub(
  subcategoryId: number,
  input: {
    name: string;
    sku?: string;
    saleRate: number;
    purchaseRate?: number;
    gstRate: number;
    hsnCode: string;
    stockQty?: number;
  }
) {
  await requireFieldAdmin();
  const product = await createProduct({
    name: input.name,
    sku: input.sku,
    unit: "pcs",
    purchaseRate: input.purchaseRate ?? input.saleRate,
    saleRate: input.saleRate,
    gstRate: input.gstRate,
    hsnCode: input.hsnCode,
    stockQty: input.stockQty ?? 0,
    reorderLevel: 10,
  });
  await assignProductToSubcategory(subcategoryId, product.id);
  touchField(["/products"]);
  return product;
}

export async function fieldProductsList() {
  await requireFieldAdmin();
  return listFieldCatalogProducts();
}

export async function fieldProductsPage(filter?: {
  q?: string;
  category?: string;
  status?: "all" | "needs" | "complete";
  visible?: "all" | "on" | "off";
  page?: number;
}) {
  await requireFieldAdmin();
  const { getProductTypes } = await import("@/lib/field-product-types");
  const { typesInUse } = await import("@/lib/field-product-type-rules");
  const [stats, categories, list, visibility, types] = await Promise.all([
    fieldProductStats(),
    fieldProductCategories(),
    listFieldProductsPage(filter),
    fieldProductVisibilityCounts(),
    getProductTypes(),
  ]);
  return {
    stats: { ...stats, hidden: visibility.hidden },
    categories,
    ...list,
    rows: list.rows.map((row) => ({ ...row, productType: types.get(row.productId) ?? "" })),
    typeOptions: typesInUse(types),
  };
}

/** Product details → In app switch: off hides the product from farmers and officers in the app. */
/** Sets a product's Field app price (ex-GST). Billing's own sale rate is never touched. */
export async function setFieldProductPrice(productId: number, value: string) {
  const user = await requireFieldAdmin();
  if (!Number.isInteger(productId) || productId <= 0) return { ok: false as const, error: "Unknown product." };
  const checked = checkFieldPriceInput(value);
  if (!checked.ok) return { ok: false as const, error: checked.error };
  const before = (await fieldPrices([productId])).get(productId) ?? null;
  if (!(await setFieldPrice(productId, checked.price))) {
    return { ok: false as const, error: "This product is not listed for the Field app." };
  }
  const name = user.name.trim() || user.phone;
  await recordActivity({
    action: "product.update",
    message: `${name} set the Field app price of product #${productId} to ₹${checked.price}${before != null ? ` (was ₹${before})` : ""}`,
    entityType: "product",
    entityId: productId,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  touchField(["/field/products", `/field/products/${productId}`]);
  return { ok: true as const, price: checked.price };
}

export async function setFieldProductVisible(productId: number, visible: boolean) {
  const user = await requireFieldAdmin();
  if (!Number.isInteger(productId) || productId <= 0) throw new Error("Unknown product.");
  await setFieldProductAppVisible(productId, visible);
  const name = user.name.trim() || user.phone;
  await recordActivity({
    action: "product.update",
    message: `${name} switched product #${productId} ${visible ? "on" : "off"} in the Field app`,
    entityType: "product",
    entityId: productId,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  touchField(["/field/products", `/field/products/${productId}`]);
  return { productId, visible };
}

/** Product details → Type (Raja, 1 Dec 2026): the label the app's type filter uses. "" clears it. */
export async function setFieldProductType(productId: number, type: string) {
  const user = await requireFieldAdmin();
  if (!Number.isInteger(productId) || productId <= 0) throw new Error("Unknown product.");
  const { cleanProductType } = await import("@/lib/field-product-type-rules");
  const { setProductTypes } = await import("@/lib/field-product-types");
  const clean = cleanProductType(type);
  await setProductTypes([{ productId, type: clean }]);
  const name = user.name.trim() || user.phone;
  await recordActivity({
    action: "product.update",
    message: clean ? `${name} set product #${productId} type to ${clean}` : `${name} cleared product #${productId} type`,
    entityType: "product",
    entityId: productId,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  return { productId, type: clean };
}

/** Farmers → Export to Excel: the farmers matching the page's search. */
export async function exportFieldFarmers(filter?: { q?: string }) {
  await requireFieldAdmin();
  return exportFieldFarmerRows({ q: filter?.q?.slice(0, 120) });
}

/** Officers → Export to Excel. */
export async function exportFieldOfficers() {
  await requireFieldAdmin();
  return exportFieldOfficerRows();
}

/** Product details → Export to Excel: every product listed for the app. */
export async function exportFieldProducts() {
  await requireFieldAdmin();
  return exportFieldProductRows();
}


export async function fieldProductDetail(productId: number) {
  await requireFieldAdmin();
  return getFieldProductDetail(productId);
}

/** English product text → Tamil (Google Translate), for the Tamil section of the detail form. */
export async function translateProductDetailToTamil(en: Record<(typeof PRODUCT_TA_KEYS)[number], string>) {
  await requireFieldAdmin();
  try {
    const { translateEnglishToTamil } = await import("@/lib/google-translate");
    const out = await translateEnglishToTamil(PRODUCT_TA_KEYS.map((key) => String(en[key] ?? "").slice(0, 4000)));
    return { ok: true as const, ta: Object.fromEntries(PRODUCT_TA_KEYS.map((key, i) => [key, out[i] ?? ""])) as Record<(typeof PRODUCT_TA_KEYS)[number], string> };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Translation failed" };
  }
}

const PRODUCT_TA_KEYS = ["displayName", "activeIngredient", "packSizes", "headline", "description", "antidote", "instructions"] as const;
/** Filled in on save when left blank: the description section (names and doses stay as typed). */
const AUTO_TA_KEYS = ["headline", "description", "antidote", "instructions"] as const;

/** Blank Tamil description fields get a Google translation of the English (skipped quietly without a key). */
async function fillBlankTamil(input: FieldProductDetailInput): Promise<FieldProductDetailInput> {
  if (!input.ta) return input;
  const ta = input.ta;
  const missing = AUTO_TA_KEYS.filter((key) => !ta[key]?.trim() && String(input[key] ?? "").trim());
  if (!missing.length || !process.env.GOOGLE_TRANSLATE_API_KEY?.trim()) return input;
  try {
    const { translateEnglishToTamil } = await import("@/lib/google-translate");
    const out = await translateEnglishToTamil(missing.map((key) => String(input[key]).slice(0, 4000)));
    const filled = { ...ta };
    missing.forEach((key, i) => {
      if (out[i]) filled[key] = out[i];
    });
    return { ...input, ta: filled };
  } catch (err) {
    console.warn("[field] Tamil auto-translate on save failed:", err instanceof Error ? err.message : err);
    return input;
  }
}

export async function saveFieldProductDetail(productId: number, input: FieldProductDetailInput) {
  await requireFieldAdmin();
  input = await fillBlankTamil(input);
  await upsertFieldProductDetail(productId, input);
  touchField(["/field/products", `/field/products/${productId}`]);
  // The form shows any Tamil that was filled in for it.
  return { ta: input.ta ?? null };
}

export async function fieldFarmersList(filter?: {
  q?: string;
  approval?: FieldFarmerApproval | "all";
  page?: number;
}) {
  await requireFieldAdmin();
  const pageSize = 100;
  const page = Math.max(1, filter?.page ?? 1);
  const query = { q: filter?.q, approval: filter?.approval };
  const [total, farmers] = await Promise.all([
    countFieldFarmers(query),
    listFieldFarmers({ ...query, limit: pageSize, offset: (page - 1) * pageSize }),
  ]);
  return { farmers, total, page, pageSize };
}

export async function fieldFarmerDetail(id: number) {
  await requireFieldAdmin();
  return getFieldFarmer(id);
}

export async function saveFieldFarmer(input: FieldFarmerInput, id?: number) {
  const user = await requireFieldAdmin();
  const before = id ? await getFieldFarmer(id) : null;
  if (id && !before) throw new Error("Farmer not found");
  const row = id ? await updateFieldFarmer(id, input) : await createFieldFarmer(input);
  if (!row) throw new Error("Farmer was not saved");
  const changed = before ? farmerChangeLabels(before, row) : [];
  await recordActivity({
    action: id ? "field.farmer.update" : "field.farmer.create",
    message: id
      ? changed.length
        ? `Updated farmer ${row.id} (${changed.join(", ")})`
        : `Updated farmer ${row.id}`
      : `Added farmer ${row.id}`,
    entityType: "customer",
    entityId: row.id,
    actor: { id: user.id, name: user.name },
  });
  touchField([`/field/farmers/${row.id}`]);
  return row;
}

function farmerChangeLabels(
  before: NonNullable<Awaited<ReturnType<typeof getFieldFarmer>>>,
  after: NonNullable<Awaited<ReturnType<typeof getFieldFarmer>>>
) {
  const labels: string[] = [];
  const pairs: Array<[string, string, string]> = [
    ["name", before.name, after.name],
    ["village", before.village, after.village],
    ["address", before.address, after.address],
    ["pin", before.pin, after.pin],
    ["territory", before.territory, after.territory],
    ["alternate phone", before.altPhone, after.altPhone],
    ["language", before.language, after.language],
    ["officer", String(before.assignedOfficerId ?? ""), String(after.assignedOfficerId ?? "")],
    ["payment", before.paymentMode, after.paymentMode],
    ["reward points", String(before.rewardPoints), String(after.rewardPoints)],
    ["photo", before.photo ?? "", after.photo ?? ""],
  ];
  for (const [label, left, right] of pairs) {
    if (left !== right) labels.push(label);
  }
  if (JSON.stringify(before.farms) !== JSON.stringify(after.farms)) labels.push("farms");
  return labels;
}

export async function approveFieldFarmer(id: number, approval: FieldFarmerApproval) {
  await requireFieldAdmin();
  const row = await setFarmerApproval(id, approval);
  touchField([`/field/farmers/${id}`]);
  return row;
}

export async function fieldOfficers() {
  await requireFieldAdmin();
  return db
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      role: users.role,
      access: users.fieldAppAccess,
      createdAt: users.createdAt,
      // Written out with table names: in a query on one table Drizzle prints bare column names,
      // so "id" here meant the farmer's own id and every officer showed 0 farmers.
      farmers: sql<number>`(select count(*)::int from customers c where c.type = 'farmer' and c.assigned_officer_id = "users"."id")`,
    })
    .from(users)
    .where(inArray(users.role, [...FIELD_OFFICER_ROLES]))
    .orderBy(users.name);
}

/* ---------- Link farmers to a field officer (Officers page) ---------- */

export type AssignableFarmer = {
  id: number;
  name: string;
  phone: string;
  village: string;
  officerId: number | null;
  officerName: string;
};

const farmerPhoneTail = sql<string>`right(regexp_replace(coalesce(${customers.phone}, ''), '\\D', '', 'g'), 10)`;

async function assignableFarmers(where: ReturnType<typeof and>, limit: number) {
  const rows = await db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      village: customers.village,
      officerId: customers.assignedOfficerId,
      officerName: users.name,
    })
    .from(customers)
    .leftJoin(users, eq(users.id, customers.assignedOfficerId))
    .where(where)
    .orderBy(asc(customers.name), asc(customers.id))
    .limit(limit);
  return rows.map(
    (row): AssignableFarmer => ({
      id: row.id,
      name: row.name,
      phone: row.phone ?? "",
      village: row.village ?? "",
      officerId: row.officerId,
      officerName: row.officerName ?? "",
    })
  );
}

/** The officer's current farmers (no query), or farmers matching a name, phone or village. */
export async function farmersForAssignment(officerId: number, query: string) {
  await requireFieldAdmin();
  const q = query.trim().replace(/[%_]/g, "");
  if (!q) {
    return assignableFarmers(and(eq(customers.type, "farmer"), eq(customers.assignedOfficerId, officerId)), 500);
  }
  const digits = q.replace(/\D/g, "");
  const pattern = `%${q}%`;
  return assignableFarmers(
    and(
      eq(customers.type, "farmer"),
      or(
        ilike(customers.name, pattern),
        ilike(customers.village, pattern),
        digits.length >= 3 ? sql`${farmerPhoneTail} like ${`%${digits}%`}` : sql`false`
      )
    ),
    60
  );
}

async function fieldOfficerById(officerId: number) {
  const [officer] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.id, officerId), inArray(users.role, [...FIELD_OFFICER_ROLES])))
    .limit(1);
  return officer ?? null;
}

/** Links farmers to an officer, moving them from any other officer. */
export async function assignFarmersToOfficer(officerId: number, farmerIds: number[]) {
  const admin = await requireFieldAdmin();
  const ids = [...new Set(farmerIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (!ids.length) return { ok: false as const, error: "Pick at least one farmer." };
  const officer = await fieldOfficerById(officerId);
  if (!officer) return { ok: false as const, error: "Officer not found." };
  const moved = await db
    .update(customers)
    .set({ assignedOfficerId: officer.id, fieldOfficerName: officer.name })
    .where(and(eq(customers.type, "farmer"), inArray(customers.id, ids)))
    .returning({ id: customers.id });
  await recordActivity({
    action: "field.farmers_assigned",
    message: `${admin.name} assigned ${moved.length} farmer${moved.length === 1 ? "" : "s"} to ${officer.name}`,
    entityType: "user",
    entityId: officer.id,
  }).catch(() => undefined);
  touchField(["/field/officers", "/field/farmers"]);
  return { ok: true as const, count: moved.length };
}

/** Links every farmer whose mobile is in the pasted text (any separators) to the officer. */
export async function assignFarmersByPhones(officerId: number, text: string) {
  await requireFieldAdmin();
  const phones = [...new Set((text.match(/\d[\d\s-]{8,}\d/g) ?? []).map((raw) => raw.replace(/\D/g, "").slice(-10)))].filter(
    (phone) => phone.length === 10
  );
  if (!phones.length) return { ok: false as const, error: "No 10-digit mobile numbers found." };
  const found = await db
    .select({ id: customers.id, phone: farmerPhoneTail })
    .from(customers)
    .where(and(eq(customers.type, "farmer"), inArray(farmerPhoneTail, phones)));
  const known = new Set(found.map((row) => row.phone));
  const missing = phones.filter((phone) => !known.has(phone));
  if (!found.length) return { ok: false as const, error: "None of these numbers belong to a farmer.", missing };
  const res = await assignFarmersToOfficer(
    officerId,
    found.map((row) => row.id)
  );
  if (!res.ok) return { ...res, missing };
  return { ok: true as const, count: res.count, missing };
}

/** Removes farmers from their officer (they stay in the directory, unassigned). */
export async function unassignFarmers(farmerIds: number[]) {
  const admin = await requireFieldAdmin();
  const ids = [...new Set(farmerIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (!ids.length) return { ok: false as const, error: "Pick at least one farmer." };
  const cleared = await db
    .update(customers)
    .set({ assignedOfficerId: null, fieldOfficerName: null })
    .where(and(eq(customers.type, "farmer"), inArray(customers.id, ids)))
    .returning({ id: customers.id });
  await recordActivity({
    action: "field.farmers_unassigned",
    message: `${admin.name} removed ${cleared.length} farmer${cleared.length === 1 ? "" : "s"} from their officer`,
    entityType: "customer",
  }).catch(() => undefined);
  touchField(["/field/officers", "/field/farmers"]);
  return { ok: true as const, count: cleared.length };
}

export async function setFieldOfficerAccess(id: number, access: boolean) {
  await requireFieldAdmin();
  await db
    .update(users)
    .set({ fieldAppAccess: access })
    .where(and(eq(users.id, id), inArray(users.role, [...FIELD_OFFICER_ROLES])));
  touchField(["/field/officers"]);
}

async function validateOfficerInput(input: { name: string; phone: string }, exceptId?: number) {
  const cleanPhone = input.phone.trim().replace(/\D/g, "").slice(-10);
  const cleanName = input.name.trim();
  if (!cleanName) return { ok: false as const, error: "Name is required" };
  if (cleanPhone.length !== 10) return { ok: false as const, error: "Valid 10-digit phone number is required" };
  const [existing] = await db
    .select({ id: users.id, name: users.name, role: users.role })
    .from(users)
    .where(
      and(
        sql`right(regexp_replace(${users.phone}, '\\D', '', 'g'), 10) = ${cleanPhone}`,
        exceptId ? ne(users.id, exceptId) : undefined
      )
    )
    .limit(1);
  if (existing) {
    return {
      ok: false as const,
      error: `${existing.name} is already listed here as ${roleLabel(existing.role)}.`,
    };
  }
  return { ok: true as const, name: cleanName, phone: cleanPhone };
}

export async function createFieldOfficer(input: { name: string; phone: string }) {
  await requireFieldAdmin();
  const valid = await validateOfficerInput(input);
  if (!valid.ok) return valid;
  const [user] = await db
    .insert(users)
    .values({ name: valid.name, phone: valid.phone, role: "sales_officer" })
    .returning();
  touchField(["/users"]);
  return { ok: true as const, user };
}

export async function updateFieldOfficer(id: number, input: { name: string; phone: string }) {
  await requireFieldAdmin();
  const valid = await validateOfficerInput(input, id);
  if (!valid.ok) return valid;
  const [user] = await db
    .update(users)
    .set({ name: valid.name, phone: valid.phone })
    .where(and(eq(users.id, id), inArray(users.role, [...FIELD_OFFICER_ROLES])))
    .returning();
  if (!user) return { ok: false as const, error: "Officer not found." };
  touchField(["/users"]);
  return { ok: true as const, user };
}

export async function deleteFieldOfficer(id: number) {
  await requireFieldAdmin();
  try {
    const deleted = await db.transaction(async (tx) => {
      await tx
        .update(customers)
        .set({ assignedOfficerId: null })
        .where(eq(customers.assignedOfficerId, id));
      return tx
        .delete(users)
        .where(and(eq(users.id, id), eq(users.role, "sales_officer")))
        .returning({ id: users.id });
    });
    if (deleted.length === 0) return { ok: false as const, error: "Officer not found." };
  } catch {
    return {
      ok: false as const,
      error: "This officer has billing history and can't be deleted. Revoke their app access instead.",
    };
  }
  touchField(["/users"]);
  return { ok: true as const };
}

export async function fieldOrdersDashboard() {
  const user = await requireFieldAdmin();
  const data = await listFieldOrders({ includeQwicks: true });
  return { ...data, canRefund: user.role === "admin" };
}

/** Notifications page: what was sent, and how many devices a new one would reach. */
export async function fieldBroadcastsPage() {
  await requireFieldAdmin();
  const [sent, audience] = await Promise.all([listBroadcasts(50), broadcastAudienceSize()]);
  return { sent, audience };
}

/** Sends a notification to every Field app user (farmers and officers). */
/** Dashboard Notifications: fills the Tamil heading and message from the English ones. */
export async function translateBroadcastToTamil(input: { titleEn: string; bodyEn: string }) {
  await requireFieldAdmin();
  try {
    const { translateEnglishToTamil } = await import("@/lib/google-translate");
    const [titleTa, bodyTa] = await translateEnglishToTamil([input.titleEn.slice(0, 500), input.bodyEn.slice(0, 4000)]);
    return { ok: true as const, titleTa, bodyTa };
  } catch (err) {
    return { ok: false as const, error: err instanceof Error ? err.message : "Translation failed" };
  }
}

export async function sendFieldBroadcast(input: BroadcastInput) {
  const user = await requireFieldAdmin();
  const name = user.name.trim() || user.phone;
  const id = await createBroadcast(input, name);
  await recordActivity({
    action: "field.broadcast",
    message: `${name} sent the app notification "${String(input.titleEn ?? "").slice(0, 80)}"`,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  revalidatePath("/field/notifications");
  return { id };
}

/** Orders → Delivery route: pending deliveries with their locations, and the office. */
export async function fieldRoutePage() {
  await requireFieldAdmin();
  const [office, stops] = await Promise.all([officeLocation(), pendingDeliveryStops()]);
  return { office, stops };
}

/** Saves where routes start and end. Takes "lat, lng" or a Google Maps link. */
export async function saveFieldOfficeLocation(text: string) {
  const user = await requireFieldAdmin();
  const point = parseLatLng(text);
  if (!point) throw new Error("Enter the office as latitude, longitude (for example 10.9617, 79.3881) or paste a Google Maps link.");
  if (!inIndia(point)) throw new Error("That point is not in India. Check the latitude and longitude are not swapped.");
  await updateSettings({ fieldOfficeLocation: `${point.lat}, ${point.lng}` });
  const name = user.name.trim() || user.phone;
  await recordActivity({ action: "settings.update", message: `${name} set the SkyWin office location for delivery routes`, actor: { id: user.id, name } }).catch(() => undefined);
  touchField(["/field/orders/route"]);
  return point;
}

/**
 * Orders → delivery step. Moves a Field app or QwicksApp order to a delivery step; the farmer
 * gets a push and sees it in the app. Cancel and refund are not steps: they go through the
 * refund panel so the money goes back.
 */
export async function setFieldOrderStage(saleId: number, step: string, note?: string) {
  const user = await requireFieldAdmin();
  if (!isDeliveryStep(step)) throw new Error("Choose a delivery step.");
  if (!Number.isInteger(saleId) || saleId <= 0) throw new Error("Unknown order.");
  const [sale] = await db
    .select({
      id: sales.id,
      status: sales.status,
      externalOrderId: sales.externalOrderId,
      invoiceNo: sales.invoiceNo,
      operatorName: sales.operatorName,
    })
    .from(sales)
    .where(and(eq(sales.id, saleId), or(fieldSaleWhere(), qwicksSaleWhere())))
    .limit(1);
  if (!sale) throw new Error("This order is not a Field app or QwicksApp order.");
  if (sale.status === "cancelled") throw new Error("This order is cancelled, so it can't move to a delivery step.");
  const cleanNote = (note ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  await recordOrderCheckpoint({
    orderId: sale.externalOrderId || sale.invoiceNo,
    saleId: sale.id,
    checkpoint: step,
    note: cleanNote || undefined,
    updatedBy: user.name.trim() || user.phone,
  });
  touchField(["/field/orders", "/shipping"]);
  return { ok: true as const };
}

export async function refundFieldOrder(saleId: number, amount: string, reason: string) {
  const admin = await requireAdmin();
  const trimmed = (reason ?? "").trim();
  if (trimmed.length < 3) throw new Error("A refund reason is required.");
  const paise = refundAmountPaise(amount, Number.MAX_SAFE_INTEGER);
  const actorName = admin.name || admin.phone || "admin";
  const result = await refundFieldPayment({
    saleId,
    amountPaise: paise,
    reason: trimmed,
    actorName,
  });
  if (result.skipped || !result.refundId) {
    throw new Error("Nothing left to refund on this order.");
  }
  await recordActivity({
    action: "sale.refund",
    message: `${actorName} refunded ₹${result.amountRupees.toFixed(2)} on sale ${saleId} through Razorpay ${result.refundId}`,
    entityType: "sale",
    entityId: saleId,
    actor: { id: admin.id, name: actorName },
  });
  touchField(["/field-orders", `/invoices/${saleId}`]);
  return result;
}

/** Signed-in field officer (or admin). Everyone else is refused on the server. */
async function requireRecommendationUser() {
  const user = await getCurrentUser();
  if (!user || !canUseFieldRecommendations(user.role)) {
    throw new RecommendationError("Only field officers can use recommendations.", 403);
  }
  return { id: user.id, name: user.name || user.phone || "Field officer", role: user.role, phone: user.phone };
}

function recommendationMessage(err: unknown, fallback: string) {
  if (err instanceof RecommendationError) return err.message;
  console.error("[field recommendations]", err);
  return fallback;
}

export async function fieldRecommendationsPage() {
  const user = await requireRecommendationUser();
  const recommendations = await listRecommendationsForUser(user);
  return { recommendations, canEdit: true, isAdmin: user.role === "admin" };
}

export async function searchFieldRecommendationProducts(query: string) {
  try {
    await requireRecommendationUser();
    const products = await searchRecommendationProducts(query);
    return { ok: true as const, products };
  } catch (err) {
    return { ok: false as const, error: recommendationMessage(err, "Search failed"), products: [] };
  }
}

export async function searchFieldRecommendationFarmers(query: string) {
  try {
    const user = await requireRecommendationUser();
    const farmers = await searchRecommendationFarmers(user, query);
    return { ok: true as const, farmers };
  } catch (err) {
    return { ok: false as const, error: recommendationMessage(err, "Search failed"), farmers: [] };
  }
}

export async function saveFieldRecommendationAction(input: {
  id?: number;
  farmerId: number;
  crop: string;
  stage: string;
  problem: string;
  note: string;
  productIds: number[];
}) {
  try {
    const user = await requireRecommendationUser();
    const saved = await saveFieldRecommendation(input, user);
    const verb = input.id ? "updated" : "added";
    await recordActivity({
      action: "field.recommendation",
      message: `${user.name} ${verb} the ${saved.crop} recommendation “${saved.problem}” for ${saved.farmerName || `farmer ${saved.farmerId}`}`,
      entityType: "field_recommendation",
      entityId: saved.id,
      actor: { id: user.id, name: user.name },
    });
    touchField();
    return { ok: true as const, id: saved.id };
  } catch (err) {
    return { ok: false as const, error: recommendationMessage(err, "Could not save recommendation.") };
  }
}

export async function deleteFieldRecommendationAction(id: number) {
  try {
    const user = await requireRecommendationUser();
    await deleteFieldRecommendation(id, user);
    await recordActivity({
      action: "field.recommendation",
      message: `${user.name} removed recommendation ${id}`,
      entityType: "field_recommendation",
      entityId: id,
      actor: { id: user.id, name: user.name },
    });
    touchField();
    return { ok: true as const };
  } catch (err) {
    return { ok: false as const, error: recommendationMessage(err, "Could not remove recommendation.") };
  }
}

function splitList(value: string) {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}


// ── Display order (Raja, 24 Nov 2026): categories, subcategories and products in the app ──

const MOVES: MoveDirection[] = ["up", "down", "top", "bottom"];
function moveDirection(direction: string): MoveDirection {
  if (!MOVES.includes(direction as MoveDirection)) throw new Error("Unknown move.");
  return direction as MoveDirection;
}

/** Moves a category up or down on the app's Products page. */
export async function moveFieldCategoryAction(id: number, direction: string) {
  await requireFieldAdmin();
  await moveFieldCategory(Number(id), moveDirection(direction));
  touchField();
}

/** Moves a subcategory up or down within its category. */
export async function moveFieldSubcategoryAction(id: number, direction: string) {
  await requireFieldAdmin();
  await moveFieldSubcategory(Number(id), moveDirection(direction));
  touchField();
}

/** Moves a product up or down within a subcategory. */
export async function moveFieldProductAction(subcategoryId: number, productId: number, direction: string) {
  await requireFieldAdmin();
  await moveFieldSubcategoryProduct(Number(subcategoryId), Number(productId), moveDirection(direction));
  touchField();
}

// ── Banners (Raja, 26 Nov 2026): app carousel on the Products page and category pages ──

async function requireBannerManager() {
  const user = await requireFieldAdmin();
  if (!canManageBanners(user.role)) throw new Error("Only admins and managers can change banners.");
  return user;
}

export async function fieldBannersPage() {
  const user = await requireFieldAdmin();
  const [banners, categories] = await Promise.all([listFieldBanners(), getFieldCatalogTree()]);
  return {
    canEdit: canManageBanners(user.role),
    banners: banners.map((b) => ({ ...b, createdAt: b.createdAt.toISOString() })),
    categories: categories.map((c) => ({ id: c.id, slug: c.slug, title: c.title })),
  };
}

export async function saveFieldBanner(input: BannerInput) {
  const user = await requireBannerManager();
  const { value, errors } = checkBanner(input, (uri) => cleanIconUri(uri));
  if (errors.length) throw new Error(errors.join(" "));
  const name = user.name.trim() || user.phone;
  const id = await createFieldBanner(value, name);
  await recordActivity({
    action: "field.banner",
    message: `${name} added an app banner (${value.placement === "category" ? `category ${value.categoryId}` : "Products page"})`,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  revalidatePath("/field/banners");
  return { id };
}

export async function setFieldBannerShown(id: number, active: boolean) {
  await requireBannerManager();
  await setFieldBannerActive(Number(id), !!active);
  revalidatePath("/field/banners");
}

export async function removeFieldBanner(id: number) {
  const user = await requireBannerManager();
  await deleteFieldBanner(Number(id));
  const name = user.name.trim() || user.phone;
  await recordActivity({ action: "field.banner", message: `${name} removed app banner ${id}`, actor: { id: user.id, name } }).catch(() => undefined);
  revalidatePath("/field/banners");
}

export async function moveFieldBannerAction(id: number, direction: string) {
  await requireBannerManager();
  await moveFieldBanner(Number(id), moveDirection(direction));
  revalidatePath("/field/banners");
}

// ---- Delivery options and allowed PIN codes (Raja, 27 Nov and 1 Dec 2026) ------------------------

async function requireDeliveryManager() {
  const user = await requireFieldAdmin();
  if (!canManageBanners(user.role)) throw new Error("Only admins and managers can change delivery settings.");
  return user;
}

export async function fieldDeliveryPage() {
  const user = await requireFieldAdmin();
  const { getAllowedPins, getDeliverySettings } = await import("@/lib/field-delivery-settings");
  const [delivery, pins] = await Promise.all([getDeliverySettings(), getAllowedPins()]);
  return { canEdit: canManageBanners(user.role), delivery, pins };
}

export async function saveFieldDeliveryOptions(input: {
  standardEnabled: boolean;
  standardLabel: string;
  standardFee: string;
  expressLabel: string;
}) {
  const user = await requireDeliveryManager();
  const { checkDeliverySettings } = await import("@/lib/field-delivery-rules");
  const { saveDeliverySettings } = await import("@/lib/field-delivery-settings");
  const { value, errors } = checkDeliverySettings(input);
  if (errors.length) throw new Error(errors.join(" "));
  await saveDeliverySettings(value);
  const name = user.name.trim() || user.phone;
  await recordActivity({
    action: "field.delivery",
    message: `${name} set app delivery: Standard ${value.standardEnabled ? `on, ${value.standardFee === 0 ? "FREE" : `₹${value.standardFee}`}` : "off"}`,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  revalidatePath("/field/delivery");
  return value;
}

export async function saveFieldAllowedPins(input: { enabled: boolean; pinsText: string }) {
  const user = await requireDeliveryManager();
  const { pinsFromText } = await import("@/lib/field-delivery-rules");
  const { saveAllowedPins } = await import("@/lib/field-delivery-settings");
  const pins = pinsFromText(input.pinsText).slice(0, 5000);
  if (input.enabled && pins.length === 0) {
    throw new Error("Add at least one 6-digit PIN code before switching the allowed list on.");
  }
  await saveAllowedPins({ enabled: !!input.enabled, pins });
  const name = user.name.trim() || user.phone;
  await recordActivity({
    action: "field.delivery",
    message: `${name} ${input.enabled ? "switched on" : "switched off"} allowed delivery PINs (${pins.length} PINs)`,
    actor: { id: user.id, name },
  }).catch(() => undefined);
  revalidatePath("/field/delivery");
  return { enabled: !!input.enabled, pins };
}

