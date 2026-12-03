"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Languages, Pencil, Plus, Sprout } from "lucide-react";
import { addCropAction, deleteCropAction, moveCropAction, setCropShownAction } from "@/lib/actions/field-crop-calendar";
import { Badge, Notice, PageHeader, buttonClass, inputClass, labelClass } from "@/components/field/kit";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import { cn } from "@/lib/utils";
import { MoveButtons, PhotoField, RemoveButton, fillBlankTamil } from "./shared";

type CropRow = {
  id: number;
  slug: string;
  nameEn: string;
  nameTa: string;
  imageUrl: string | null;
  active: boolean;
  stageCount: number;
  pestCount: number;
  sprayProblemCount: number;
};

export function CropList({ canEdit, crops }: { canEdit: boolean; crops: CropRow[] }) {
  const t = useFieldText();
  const c = t.cropCal;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [nameEn, setNameEn] = useState("");
  const [nameTa, setNameTa] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [filling, setFilling] = useState(false);

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: string) {
    setError("");
    setNotice("");
    start(async () => {
      try {
        const res = await fn();
        if (!res.ok) return setError(res.error);
        if (done) setNotice(done);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.common.somethingWrong);
      }
    });
  }

  function add() {
    setError("");
    setNotice("");
    start(async () => {
      const res = await addCropAction({ nameEn, nameTa, image, active: true });
      if (!res.ok) return setError(res.error);
      router.push(`/field/crop-calendar/${res.cropId}`);
    });
  }

  async function fill() {
    setFilling(true);
    setError("");
    const res = await fillBlankTamil([{ en: nameEn, ta: nameTa, set: setNameTa }]);
    setFilling(false);
    if (res.error) setError(res.error);
    else setNotice(res.filled ? c.filled : c.nothingToFill);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title={c.title}
        description={c.subtitle}
        actions={
          canEdit && !adding ? (
            <button type="button" className={buttonClass("primary")} onClick={() => setAdding(true)}>
              <Plus aria-hidden /> {c.addCrop}
            </button>
          ) : null
        }
      />
      {error ? <Notice tone="red">{error}</Notice> : null}
      {notice && !error ? <Notice>{notice}</Notice> : null}
      {!canEdit ? <Notice tone="amber">{c.notAllowed}</Notice> : null}

      {canEdit && adding ? (
        <form
          className="grid gap-4 rounded-2xl border border-[#1E3317]/10 bg-white p-5 shadow-sm md:grid-cols-[auto_1fr]"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <h2 className="text-base font-bold text-[#1E3317] md:col-span-2">{c.addCrop}</h2>
          <div>
            <span className={labelClass}>{c.photo}</span>
            <PhotoField value={image} onChange={setImage} text={c} onError={setError} />
          </div>
          <div className="grid content-start gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="crop-name-en" className={labelClass}>{c.nameEn}</label>
              <input id="crop-name-en" value={nameEn} onChange={(e) => setNameEn(e.target.value)} maxLength={120} required className={inputClass} />
            </div>
            <div>
              <label htmlFor="crop-name-ta" className={labelClass}>{c.nameTa}</label>
              <input id="crop-name-ta" value={nameTa} onChange={(e) => setNameTa(e.target.value)} maxLength={120} className={inputClass} />
            </div>
            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              <button type="button" className={buttonClass("secondary")} disabled={filling || !nameEn.trim()} onClick={() => void fill()}>
                <Languages aria-hidden /> {filling ? c.filling : c.fillTamil}
              </button>
              <button type="button" className={buttonClass("ghost")} onClick={() => setAdding(false)}>
                {t.common.cancel}
              </button>
              <button type="submit" className={buttonClass("primary")} disabled={pending || !nameEn.trim()}>
                {pending ? c.adding : c.addCrop}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <section className="rounded-2xl border border-[#1E3317]/10 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#1E3317]/8 px-5 py-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#1E3317]">
            <Sprout className="h-4 w-4" aria-hidden /> {c.crops}
          </h2>
          <span className="text-xs text-[#5E6B62]">{crops.length}</span>
        </div>
        {crops.length === 0 ? (
          <p className="px-5 py-6 text-sm text-[#5E6B62]">{c.empty}</p>
        ) : (
          <ul className="divide-y divide-[#1E3317]/8">
            {crops.map((crop, i) => (
              <li key={crop.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
                <Link href={`/field/crop-calendar/${crop.id}`} className="shrink-0">
                  {crop.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={crop.imageUrl} alt="" className={cn("aspect-[4/3] w-28 rounded-xl border border-[#1E3317]/10 object-cover", !crop.active && "opacity-50")} />
                  ) : (
                    <div className="flex aspect-[4/3] w-28 items-center justify-center rounded-xl bg-[#EDF2E7] text-xs text-[#5E6B62]">{c.noPhoto}</div>
                  )}
                </Link>
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <Link href={`/field/crop-calendar/${crop.id}`} className="font-semibold text-[#1E3317] hover:underline">
                    {crop.nameEn}
                    {crop.nameTa ? <span className="ml-2 font-normal text-[#5E6B62]">{crop.nameTa}</span> : null}
                  </Link>
                  <p className="text-xs text-[#5E6B62]">
                    {fmt(c.counts, { stages: crop.stageCount, pests: crop.pestCount, problems: crop.sprayProblemCount })}
                  </p>
                  <Badge tone={crop.active ? "green" : "grey"}>{crop.active ? c.shown : c.hidden}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/field/crop-calendar/${crop.id}`} className={buttonClass("secondary", "sm")}>
                    <Pencil aria-hidden /> {canEdit ? c.edit : c.open}
                  </Link>
                  {canEdit ? (
                    <>
                      <MoveButtons index={i} count={crops.length} disabled={pending} text={c} onMove={(by) => run(() => moveCropAction(crop.id, by < 0 ? "up" : "down"))} />
                      <button type="button" disabled={pending} className={buttonClass("secondary", "sm")} onClick={() => run(() => setCropShownAction(crop.id, !crop.active))}>
                        {crop.active ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {crop.active ? c.hide : c.show}
                      </button>
                      <RemoveButton
                        label={c.delete}
                        question={fmt(c.deleteCropConfirm, { name: crop.nameEn, stages: crop.stageCount, pests: crop.pestCount })}
                        disabled={pending}
                        text={c}
                        cancel={t.common.cancel}
                        onConfirm={() => run(() => deleteCropAction(crop.id), c.deleted)}
                      />
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
