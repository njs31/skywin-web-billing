import { fieldCouponsPage } from "@/lib/actions/field-coupons";
import { CouponsDesk } from "./coupons-desk";

export const dynamic = "force-dynamic";

/** Coupon codes for the app's cart (admins and managers edit). */
export default async function FieldCouponsPage() {
  const data = await fieldCouponsPage();
  return <CouponsDesk canEdit={data.canEdit} coupons={data.coupons} categories={data.categories} />;
}
