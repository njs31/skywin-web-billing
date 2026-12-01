"use server";

import { revalidatePath } from "next/cache";
import { requireFieldAdmin } from "@/lib/actions/auth";
import { canManageBanners } from "@/lib/field-banner-rules";
import { recordActivity } from "@/lib/queries/activity-logs";
import { checkVariantGroup, packValueFromName, type VariantGroupInput } from "@/lib/field-variant-rules";
import {
  deleteVariantGroup,
  listVariantGroups,
  productsInOtherGroups,
  saveVariantGroup,
  searchProductsForVariants,
} from "@/lib/field-variants";

async function requireVariantManager() {
  const user = await requireFieldAdmin();
  if (!canManageBanners(user.role)) throw new Error("Only admins and managers can change sizes.");
  return user;
}

const nameOf = (user: { name: string; phone: string | null }) => user.name.trim() || user.phone || "Someone";

export async function fieldVariantsPage() {
  const user = await requireFieldAdmin();
  return { canEdit: canManageBanners(user.role), groups: await listVariantGroups() };
}

export async function searchFieldVariantProducts(q: string) {
  await requireFieldAdmin();
  const rows = await searchProductsForVariants(String(q || "").slice(0, 60));
  // The size in the name is offered as the starting value.
  return rows.map((r) => ({ ...r, suggested: packValueFromName(r.name) }));
}

export async function saveFieldVariantGroup(id: number | null, input: VariantGroupInput) {
  const user = await requireVariantManager();
  const { value, errors } = checkVariantGroup(input);
  if (!value) throw new Error(errors.join(" "));
  const taken = await productsInOtherGroups(value.members.map((m) => m.productId), id);
  if (taken.length) {
    throw new Error(taken.map((t) => `${t.name} is already in “${t.title}”.`).join(" ") + " Remove it there first.");
  }
  const savedId = await saveVariantGroup(id, value, nameOf(user));
  await recordActivity({
    action: "field.variants",
    message: `${nameOf(user)} ${id ? "changed" : "made"} size group “${value.title}” (${value.members.length} sizes)`,
    entityType: "field_variant_group",
    entityId: savedId,
    actor: { id: user.id, name: nameOf(user) },
  }).catch(() => undefined);
  revalidatePath("/field/variants");
  return savedId;
}

export async function deleteFieldVariantGroup(id: number) {
  const user = await requireVariantManager();
  await deleteVariantGroup(id);
  await recordActivity({
    action: "field.variants",
    message: `${nameOf(user)} deleted size group #${id}`,
    entityType: "field_variant_group",
    entityId: id,
    actor: { id: user.id, name: nameOf(user) },
  }).catch(() => undefined);
  revalidatePath("/field/variants");
}
