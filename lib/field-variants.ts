/**
 * Size groups stored in field_variant_groups / field_variant_members; rules in
 * lib/field-variant-rules.ts. The app gets each product's group (with its sizes, smallest
 * first) on /api/field/product-batches and /api/field/products/[id].
 */
import { and, asc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { fieldVariantGroups, fieldVariantMembers, products } from "@/db/schema";
import { sortVariantMembers, type VariantGroupForm } from "@/lib/field-variant-rules";

export type ProductVariant = {
  groupId: number;
  title: string;
  option1Name: string;
  option2Name: string | null;
  value1: string;
  value2: string | null;
  /** Every size in the group, smallest first (this product included). */
  members: Array<{ productId: number; value1: string; value2: string | null }>;
};

/** Group info for each of these products that belongs to a size group. */
export async function variantsForProducts(productIds: number[]) {
  const out = new Map<number, ProductVariant>();
  const ids = [...new Set(productIds)].filter((id) => Number.isInteger(id) && id > 0);
  if (!ids.length) return out;
  const groupIds = await db
    .selectDistinct({ groupId: fieldVariantMembers.groupId })
    .from(fieldVariantMembers)
    .where(inArray(fieldVariantMembers.productId, ids));
  if (!groupIds.length) return out;
  const rows = await db
    .select({
      groupId: fieldVariantGroups.id,
      title: fieldVariantGroups.title,
      option1Name: fieldVariantGroups.option1Name,
      option2Name: fieldVariantGroups.option2Name,
      productId: fieldVariantMembers.productId,
      value1: fieldVariantMembers.value1,
      value2: fieldVariantMembers.value2,
      sortOrder: fieldVariantMembers.sortOrder,
    })
    .from(fieldVariantMembers)
    .innerJoin(fieldVariantGroups, eq(fieldVariantGroups.id, fieldVariantMembers.groupId))
    .innerJoin(products, eq(products.id, fieldVariantMembers.productId))
    .where(and(inArray(fieldVariantMembers.groupId, groupIds.map((g) => g.groupId)), eq(products.isActive, true)));
  const byGroup = new Map<number, typeof rows>();
  for (const row of rows) byGroup.set(row.groupId, [...(byGroup.get(row.groupId) ?? []), row]);
  for (const members of byGroup.values()) {
    // A group with one product left is just a product.
    if (members.length < 2) continue;
    const sorted = sortVariantMembers(members);
    const list = sorted.map((m) => ({ productId: m.productId, value1: m.value1, value2: m.value2 }));
    for (const m of sorted) {
      if (!ids.includes(m.productId)) continue;
      out.set(m.productId, {
        groupId: m.groupId,
        title: m.title,
        option1Name: m.option1Name,
        option2Name: m.option2Name,
        value1: m.value1,
        value2: m.value2,
        members: list,
      });
    }
  }
  return out;
}

/** Every group with its products, for the dashboard. */
export async function listVariantGroups() {
  const groups = await db.select().from(fieldVariantGroups).orderBy(asc(fieldVariantGroups.title));
  if (!groups.length) return [];
  const members = await db
    .select({
      groupId: fieldVariantMembers.groupId,
      productId: fieldVariantMembers.productId,
      value1: fieldVariantMembers.value1,
      value2: fieldVariantMembers.value2,
      sortOrder: fieldVariantMembers.sortOrder,
      name: products.name,
      sku: products.sku,
      stockQty: products.stockQty,
      isActive: products.isActive,
    })
    .from(fieldVariantMembers)
    .innerJoin(products, eq(products.id, fieldVariantMembers.productId));
  return groups.map((g) => ({
    id: g.id,
    title: g.title,
    option1Name: g.option1Name,
    option2Name: g.option2Name,
    members: sortVariantMembers(members.filter((m) => m.groupId === g.id)).map((m) => ({
      productId: m.productId,
      value1: m.value1,
      value2: m.value2,
      name: m.name,
      sku: m.sku,
      stock: Number(m.stockQty) || 0,
      active: m.isActive,
    })),
  }));
}

/** Products to add to a group: name or SKU search, with the group each is already in. */
export async function searchProductsForVariants(q: string) {
  const text = q.trim();
  if (text.length < 2) return [];
  const rows = await db
    .select({
      productId: products.id,
      name: products.name,
      sku: products.sku,
      stockQty: products.stockQty,
      groupId: fieldVariantMembers.groupId,
      groupTitle: fieldVariantGroups.title,
    })
    .from(products)
    .leftJoin(fieldVariantMembers, eq(fieldVariantMembers.productId, products.id))
    .leftJoin(fieldVariantGroups, eq(fieldVariantGroups.id, fieldVariantMembers.groupId))
    .where(and(eq(products.isActive, true), or(ilike(products.name, `%${text}%`), ilike(products.sku, `%${text}%`))))
    .orderBy(asc(products.name))
    .limit(25);
  return rows.map((r) => ({ ...r, stock: Number(r.stockQty) || 0 }));
}

/** Products already in another group (a product can only be in one). */
export async function productsInOtherGroups(productIds: number[], exceptGroupId: number | null) {
  if (!productIds.length) return [];
  return db
    .select({ productId: fieldVariantMembers.productId, title: fieldVariantGroups.title, name: products.name })
    .from(fieldVariantMembers)
    .innerJoin(fieldVariantGroups, eq(fieldVariantGroups.id, fieldVariantMembers.groupId))
    .innerJoin(products, eq(products.id, fieldVariantMembers.productId))
    .where(
      and(
        inArray(fieldVariantMembers.productId, productIds),
        exceptGroupId ? ne(fieldVariantMembers.groupId, exceptGroupId) : sql`true`
      )
    );
}

export async function saveVariantGroup(id: number | null, form: VariantGroupForm, actor: string) {
  return db.transaction(async (tx) => {
    let groupId = id;
    if (groupId) {
      await tx
        .update(fieldVariantGroups)
        .set({ title: form.title, option1Name: form.option1Name, option2Name: form.option2Name })
        .where(eq(fieldVariantGroups.id, groupId));
      await tx.delete(fieldVariantMembers).where(eq(fieldVariantMembers.groupId, groupId));
    } else {
      const [row] = await tx
        .insert(fieldVariantGroups)
        .values({ title: form.title, option1Name: form.option1Name, option2Name: form.option2Name, createdBy: actor })
        .returning({ id: fieldVariantGroups.id });
      groupId = row.id;
    }
    await tx.insert(fieldVariantMembers).values(
      form.members.map((m) => ({ groupId: groupId as number, productId: m.productId, value1: m.value1, value2: m.value2, sortOrder: m.sortOrder }))
    );
    return groupId as number;
  });
}

export async function deleteVariantGroup(id: number) {
  await db.delete(fieldVariantGroups).where(eq(fieldVariantGroups.id, id));
}
