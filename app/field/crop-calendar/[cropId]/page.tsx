import { notFound } from "next/navigation";
import { cropEditorPage } from "@/lib/actions/field-crop-calendar";
import { CropEditor } from "./crop-editor";

export const dynamic = "force-dynamic";

export default async function FieldCropPage({ params }: { params: Promise<{ cropId: string }> }) {
  const { cropId } = await params;
  const id = Number(cropId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const data = await cropEditorPage(id);
  if (!data) notFound();
  return <CropEditor key={data.crop.id} {...data} />;
}
