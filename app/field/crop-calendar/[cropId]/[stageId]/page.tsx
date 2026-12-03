import { notFound } from "next/navigation";
import { stageEditorPage } from "@/lib/actions/field-crop-calendar";
import { StageEditor } from "./stage-editor";

export const dynamic = "force-dynamic";

export default async function FieldCropStagePage({ params }: { params: Promise<{ cropId: string; stageId: string }> }) {
  const { cropId, stageId } = await params;
  const crop = Number(cropId);
  const stage = Number(stageId);
  if (!Number.isInteger(crop) || crop <= 0 || !Number.isInteger(stage) || stage <= 0) notFound();
  const data = await stageEditorPage(crop, stage);
  if (!data) notFound();
  return <StageEditor key={data.stage.id} {...data} />;
}
