"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Languages, ListOrdered, Pencil, Plus, SprayCan } from "lucide-react";
import {
  addStageAction,
  deleteStageAction,
  moveStageAction,
  saveCropAction,
  setStageShownAction,
} from "@/lib/actions/field-crop-calendar";
import { Badge, Notice, PageHeader, buttonClass, inputClass, labelClass } from "@/components/field/kit";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import type { SpraySection } from "@/lib/field-crop-calendar-rules";
import { cn } from "@/lib/utils";
import { MoveButtons, PhotoField, RemoveButton, confirmLeave, fillBlankTamil, formatWhen, useUnsavedWarning } from "../shared";
import { SprayGuideEditor } from "./spray-editor";

type Crop = {
  id: number;
  slug: string;
  nameEn: string;
  nameTa: string;
  imageUrl: string | null;
  active: boolean;
  updatedAt: string;
  sprayUpdatedAt: string;
  updatedBy: string | null;
  sprayGuide: SpraySection[];
};

type StageRow = {
  id: number;
  key: string;
  nameEn: string;
  nameTa: string;
  windowEn: string;
  windowTa: string;
  imageUrl: string | null;
  active: boolean;
  pestCount: number;
  lineCount: number;
};

export function CropEditor({
  canEdit,
  crop,
  stages,
  productNames,
  sprayUses,
}: {
  canEdit: boolean;
  crop: Crop;
  stages: StageRow[];
  productNames: Record<number, string>;
  sprayUses: Record<string, string[]>;
}) {
  const t = useFieldText();
  const c = t.cropCal;
  const router = useRouter();
  const [tab, setTab] = useState<"stages" | "spray">("stages");
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Crop details form
  const [nameEn, setNameEn] = useState(crop.nameEn);
  const [nameTa, setNameTa] = useState(crop.nameTa);
  const [image, setImage] = useState<string | null>(crop.imageUrl);
  const [active, setActive] = useState(crop.active);
  const [seen, setSeen] = useState(crop.updatedAt);
  const [saved, setSaved] = useState({ nameEn: crop.nameEn, nameTa: crop.nameTa, image: crop.imageUrl, active: crop.active });
  const [filling, setFilling] = useState(false);
  const detailsDirty = nameEn !== saved.nameEn || nameTa !== saved.nameTa || image !== saved.image || active !== saved.active;
  const [sprayDirty, setSprayDirty] = useState(false);
  useUnsavedWarning(detailsDirty || sprayDirty, c.leaveWarning);

  // New stage
  const [addingStage, setAddingStage] = useState(false);
  const [stageEn, setStageEn] = useState("");
  const [stageTa, setStageTa] = useState("");

  function say(res: { ok: true } | { ok: false; error: string }, done?: string) {
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    if (done) setNotice(done);
    return true;
  }

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: string) {
    setError("");
    setNotice("");
    start(async () => {
      try {
        if (say(await fn(), done)) router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.common.somethingWrong);
      }
    });
  }

  function saveDetails() {
    setError("");
    setNotice("");
    const input = { nameEn, nameTa, image, active };
    start(async () => {
      try {
        const res = await saveCropAction(crop.id, input, seen);
        if (!say(res, c.saved) || !res.ok) return;
        setSeen(res.updatedAt);
        setSaved({ nameEn: nameEn.replace(/\s+/g, " ").trim(), nameTa: nameTa.replace(/\s+/g, " ").trim(), image, active });
        setNameEn((v) => v.replace(/\s+/g, " ").trim());
        setNameTa((v) => v.replace(/\s+/g, " ").trim());
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.common.somethingWrong);
      }
    });
  }

  async function fill(pairs: Parameters<typeof fillBlankTamil>[0]) {
    setFilling(true);
    setError("");
    setNotice("");
    const res = await fillBlankTamil(pairs);
    setFilling(false);
    if (res.error) setError(res.error);
    else setNotice(res.filled ? c.filled : c.nothingToFill);
  }

  function addStage() {
    setError("");
    setNotice("");
    start(async () => {
      const res = await addStageAction(crop.id, stageEn, stageTa);
      if (!say(res) || !res.ok) return;
      if (!confirmLeave(detailsDirty || sprayDirty, c)) {
        setAddingStage(false);
        setStageEn("");
        setStageTa("");
        router.refresh();
        return;
      }
      router.push(`/field/crop-calendar/${crop.id}/${res.stageId}`);
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        back={{ href: "/field/crop-calendar", label: c.backToCrops }}
        title={crop.nameEn}
        description={crop.updatedBy ? fmt(c.lastSaved, { name: crop.updatedBy, when: formatWhen(crop.updatedAt) }) : undefined}
      />
      {error ? <Notice tone="red">{error}</Notice> : null}
      {notice && !error ? <Notice>{notice}</Notice> : null}
      {!canEdit ? <Notice tone="amber">{c.notAllowed}</Notice> : null}

      <form
        className="grid gap-4 rounded-2xl border border-[#1E3317]/10 bg-white p-5 shadow-sm md:grid-cols-[auto_1fr]"
        onSubmit={(e) => {
          e.preventDefault();
          saveDetails();
        }}
      >
        <div className="flex items-center justify-between md:col-span-2">
          <h2 className="text-base font-bold text-[#1E3317]">{c.cropDetails}</h2>
          <span className="text-xs text-[#5E6B62]">{fmt(c.appAddress, { slug: crop.slug })}</span>
        </div>
        <div>
          <span className={labelClass}>{c.photo}</span>
          <PhotoField value={image} onChange={setImage} disabled={!canEdit} text={c} onError={setError} />
          {canEdit ? <p className="mt-2 max-w-xs text-xs text-[#5E6B62]">{c.photoHelp}</p> : null}
        </div>
        <fieldset disabled={!canEdit} className="grid content-start gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="crop-en" className={labelClass}>{c.nameEn}</label>
            <input id="crop-en" value={nameEn} onChange={(e) => setNameEn(e.target.value)} maxLength={120} required className={inputClass} />
          </div>
          <div>
            <label htmlFor="crop-ta" className={labelClass}>{c.nameTa}</label>
            <input id="crop-ta" value={nameTa} onChange={(e) => setNameTa(e.target.value)} maxLength={120} className={inputClass} />
          </div>
          <label className="flex items-center gap-2 text-sm text-[#1E3317] sm:col-span-2">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#245B3E]" />
            {c.shownBox}
          </label>
          {canEdit ? (
            <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2">
              {detailsDirty ? <span className="mr-auto text-xs font-medium text-[#8A6A12]">{c.unsaved}</span> : null}
              <button type="button" className={buttonClass("secondary")} disabled={filling || !nameEn.trim()} onClick={() => void fill([{ en: nameEn, ta: nameTa, set: setNameTa }])}>
                <Languages aria-hidden /> {filling ? c.filling : c.fillTamil}
              </button>
              <button type="submit" className={buttonClass("primary")} disabled={pending || !detailsDirty || !nameEn.trim()}>
                {pending ? c.saving : c.save}
              </button>
            </div>
          ) : null}
        </fieldset>
      </form>

      <div className="flex gap-2 border-b border-[#1E3317]/10">
        {(
          [
            ["stages", c.stagesTab, ListOrdered],
            ["spray", c.sprayTab, SprayCan],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-semibold",
              tab === key ? "border-[#245B3E] text-[#1E3317]" : "border-transparent text-[#5E6B62] hover:text-[#1E3317]"
            )}
          >
            <Icon className="h-4 w-4" aria-hidden /> {label}
            {key === "spray" && sprayDirty ? <span className="h-2 w-2 rounded-full bg-[#C98A12]" aria-label={c.unsaved} /> : null}
          </button>
        ))}
      </div>

      {/* Both stay mounted so unsaved Spray guide edits survive switching tabs. */}
      <section className={cn("rounded-2xl border border-[#1E3317]/10 bg-white shadow-sm", tab !== "stages" && "hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3317]/8 px-5 py-3">
          <h2 className="text-sm font-bold text-[#1E3317]">
            {c.stages} <span className="font-normal text-[#5E6B62]">({stages.length})</span>
          </h2>
          {canEdit && !addingStage ? (
            <button type="button" className={buttonClass("primary", "sm")} onClick={() => setAddingStage(true)}>
              <Plus aria-hidden /> {c.addStage}
            </button>
          ) : null}
        </div>
        {canEdit && addingStage ? (
          <form
            className="grid gap-3 border-b border-[#1E3317]/8 bg-[#FAFBF7] px-5 py-4 sm:grid-cols-[1fr_1fr_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              addStage();
            }}
          >
            <div>
              <label htmlFor="stage-new-en" className={labelClass}>{c.nameEn}</label>
              <input id="stage-new-en" value={stageEn} onChange={(e) => setStageEn(e.target.value)} maxLength={120} required className={inputClass} autoFocus />
            </div>
            <div>
              <label htmlFor="stage-new-ta" className={labelClass}>{c.nameTa}</label>
              <input id="stage-new-ta" value={stageTa} onChange={(e) => setStageTa(e.target.value)} maxLength={120} className={inputClass} />
            </div>
            <div className="flex items-end gap-2">
              <button type="button" className={buttonClass("ghost")} onClick={() => setAddingStage(false)}>
                {t.common.cancel}
              </button>
              <button type="submit" className={buttonClass("primary")} disabled={pending || !stageEn.trim()}>
                {pending ? c.adding : c.addStage}
              </button>
            </div>
          </form>
        ) : null}
        {stages.length === 0 ? (
          <p className="px-5 py-6 text-sm text-[#5E6B62]">{c.noStages}</p>
        ) : (
          <ul className="divide-y divide-[#1E3317]/8">
            {stages.map((stage, i) => {
              const href = `/field/crop-calendar/${crop.id}/${stage.id}`;
              return (
                <li key={stage.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
                  <Link href={href} className="shrink-0">
                    {stage.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={stage.imageUrl} alt="" className={cn("aspect-[4/3] w-24 rounded-lg border border-[#1E3317]/10 object-cover", !stage.active && "opacity-50")} />
                    ) : (
                      <div className="flex aspect-[4/3] w-24 items-center justify-center rounded-lg bg-[#EDF2E7] text-[11px] text-[#5E6B62]">{c.noPhoto}</div>
                    )}
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1 text-sm">
                    <p className="font-semibold text-[#1E3317]">
                      {i + 1}. {stage.nameEn}
                      {stage.nameTa ? <span className="ml-2 font-normal text-[#5E6B62]">{stage.nameTa}</span> : null}
                    </p>
                    {stage.windowEn ? <p className="text-xs font-medium text-[#2D6A9F]">{stage.windowEn}</p> : null}
                    <p className="text-xs text-[#5E6B62]">{fmt(c.stageCounts, { lines: stage.lineCount, pests: stage.pestCount })}</p>
                    <Badge tone={stage.active ? "green" : "grey"}>{stage.active ? c.shown : c.hidden}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={href} className={buttonClass("secondary", "sm")}>
                      <Pencil aria-hidden /> {canEdit ? c.edit : c.open}
                    </Link>
                    {canEdit ? (
                      <>
                        <MoveButtons index={i} count={stages.length} disabled={pending} text={c} onMove={(by) => run(() => moveStageAction(crop.id, stage.id, by < 0 ? "up" : "down"))} />
                        <button type="button" disabled={pending} className={buttonClass("secondary", "sm")} onClick={() => run(() => setStageShownAction(crop.id, stage.id, !stage.active))}>
                          {stage.active ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {stage.active ? c.hide : c.show}
                        </button>
                        <RemoveButton
                          label={c.delete}
                          question={fmt(c.deleteStageConfirm, { name: stage.nameEn, pests: stage.pestCount })}
                          disabled={pending}
                          text={c}
                          cancel={t.common.cancel}
                          onConfirm={() => run(() => deleteStageAction(crop.id, stage.id), c.deleted)}
                        />
                      </>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className={cn(tab !== "spray" && "hidden")}>
        <SprayGuideEditor
          cropId={crop.id}
          canEdit={canEdit}
          initial={crop.sprayGuide}
          seen={crop.sprayUpdatedAt}
          productNames={productNames}
          uses={sprayUses}
          onDirty={setSprayDirty}
        />
      </div>
    </div>
  );
}
