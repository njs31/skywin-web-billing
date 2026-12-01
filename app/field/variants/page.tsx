import { fieldVariantsPage } from "@/lib/actions/field-variants";
import { VariantsDesk } from "./variants-desk";

export const dynamic = "force-dynamic";

/** Sizes of one product grouped into one app card (admins and managers edit). */
export default async function FieldVariantsPage() {
  const data = await fieldVariantsPage();
  return <VariantsDesk canEdit={data.canEdit} groups={data.groups} />;
}
