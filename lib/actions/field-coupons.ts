"use server";

import { revalidatePath } from "next/cache";
import { requireFieldAdmin } from "@/lib/actions/auth";
import { canManageBanners } from "@/lib/field-banner-rules";
import { recordActivity } from "@/lib/queries/activity-logs";
import { getFieldCatalogTree } from "@/lib/queries/field-catalog";
import { checkCoupon, type CouponInput } from "@/lib/field-coupon-rules";
import { codeTaken, deleteCoupon, listCoupons, saveCoupon, setCouponActive } from "@/lib/field-coupons";

async function requireCouponManager() {
  const user = await requireFieldAdmin();
  if (!canManageBanners(user.role)) throw new Error("Only admins and managers can change coupons.");
  return user;
}

const nameOf = (user: { name: string; phone: string | null }) => user.name.trim() || user.phone || "Someone";

export async function fieldCouponsPage() {
  const user = await requireFieldAdmin();
  const [coupons, tree] = await Promise.all([listCoupons(), getFieldCatalogTree()]);
  return {
    canEdit: canManageBanners(user.role),
    coupons: coupons.map((c) => ({
      ...c,
      startsAt: c.startsAt ? c.startsAt.toISOString() : null,
      endsAt: c.endsAt ? c.endsAt.toISOString() : null,
    })),
    categories: tree.map((c) => ({ slug: c.slug, title: c.title })),
  };
}

export async function saveFieldCoupon(id: number | null, input: CouponInput) {
  const user = await requireCouponManager();
  const { value, errors } = checkCoupon(input);
  if (!value) throw new Error(errors.join(" "));
  if (await codeTaken(value.code, id)) throw new Error(`Another coupon already uses the code ${value.code}.`);
  const savedId = await saveCoupon(id, value, nameOf(user));
  await recordActivity({
    action: "field.coupon",
    message: `${nameOf(user)} ${id ? "changed" : "added"} coupon ${value.code} (${value.kind === "percent" ? `${value.value}%` : `₹${value.value}`})`,
    entityType: "field_coupon",
    entityId: savedId,
    actor: { id: user.id, name: nameOf(user) },
  }).catch(() => undefined);
  revalidatePath("/field/coupons");
  return savedId;
}

export async function setFieldCouponActive(id: number, active: boolean) {
  const user = await requireCouponManager();
  await setCouponActive(id, active);
  await recordActivity({
    action: "field.coupon",
    message: `${nameOf(user)} switched coupon #${id} ${active ? "on" : "off"}`,
    entityType: "field_coupon",
    entityId: id,
    actor: { id: user.id, name: nameOf(user) },
  }).catch(() => undefined);
  revalidatePath("/field/coupons");
}

export async function deleteFieldCoupon(id: number) {
  const user = await requireCouponManager();
  await deleteCoupon(id);
  await recordActivity({
    action: "field.coupon",
    message: `${nameOf(user)} deleted coupon #${id}`,
    entityType: "field_coupon",
    entityId: id,
    actor: { id: user.id, name: nameOf(user) },
  }).catch(() => undefined);
  revalidatePath("/field/coupons");
}
