import { fieldRelatedPage } from "@/lib/actions/field-related";
import { RelatedDesk } from "./related-desk";

export const dynamic = "force-dynamic";

/** "Related products" row in the app's cart: one list for every cart (admins and managers edit). */
export default async function FieldRelatedPage() {
  const data = await fieldRelatedPage();
  return <RelatedDesk canEdit={data.canEdit} rows={data.rows} max={data.max} />;
}
