import { cropCalendarPage } from "@/lib/actions/field-crop-calendar";
import { CropList } from "./crop-list";

export const dynamic = "force-dynamic";

/** Crop Calendar in the app: crops, stages, pests and Spray guides (admins and managers change it). */
export default async function FieldCropCalendarPage() {
  const data = await cropCalendarPage();
  return <CropList canEdit={data.canEdit} crops={data.crops} />;
}
