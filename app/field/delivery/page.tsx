import { fieldDeliveryPage } from "@/lib/actions/field";
import { DeliveryDesk } from "./delivery-desk";

export const dynamic = "force-dynamic";

/** Delivery options in the app and the PIN codes orders may go to (admins and managers edit). */
export default async function FieldDeliveryPage() {
  const data = await fieldDeliveryPage();
  return <DeliveryDesk canEdit={data.canEdit} delivery={data.delivery} pins={data.pins} />;
}
