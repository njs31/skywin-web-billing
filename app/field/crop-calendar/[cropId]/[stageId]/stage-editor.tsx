"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages, Plus } from "lucide-react";
import { saveStageAction } from "@/lib/actions/field-crop-calendar";
import { Notice, PageHeader, buttonClass, inputClass, labelClass } from "@/components/field/kit";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import { resolvePestSpray, type CropPest, type SprayLink, type SpraySection } from "@/lib/field-crop-calendar-rules";
import { cn } from "@/lib/utils";
import { MoveButtons, PhotoField, RemoveButton, fillBlankTamil, formatWhen, moveItem, removeAt, replaceAt, useUnsavedWarning, type CropText } from "../../shared";

type Stage = {
  id: number;
  key: string;
  nameEn: string;
  nameTa: string;
  windowEn: string;
  windowTa: string;
  bodyEn: string[];
  bodyTa: string[];
  imageUrl: string | null;
  pestsTitleEn: string;
  pestsTitleTa: string;
  pests: CropPest[];
  active: boolean;
  updatedAt: string;
  updatedBy: string | null;
};

type PestForm = { uid: string; en: string; ta: string; bodyEn: string; bodyTa: string; image: string | null; active: boolean; spray: SprayLink };
type Form = {
  nameEn: string;
  nameTa: string;
  windowEn: string;
  windowTa: string;
  bodyEn: string;
  bodyTa: string;
  image: string | null;
  pestsTitleEn: string;
  pestsTitleTa: string;
  active: boolean;
  pests: PestForm[];
};

let counter = 0;
const uid = () => `p${++counter}`;

function toForm(s: Stage): Form {
  return {
    nameEn: s.nameEn,
    nameTa: s.nameTa,
    windowEn: s.windowEn,
    windowTa: s.windowTa,
    bodyEn: s.bodyEn.join("\n"),
    bodyTa: s.bodyTa.join("\n"),
    image: s.imageUrl,
    pestsTitleEn: s.pestsTitleEn,
    pestsTitleTa: s.pestsTitleTa,
    active: s.active,
    pests: s.pests.map((p) => ({
      uid: uid(),
      en: p.en,
      ta: p.ta,
      bodyEn: p.bodyEn.join("\n"),
      bodyTa: p.bodyTa.join("\n"),
      image: p.image,
      active: p.active !== false,
      spray: p.spray ?? { mode: "auto" },
    })),
  };
}

/** What would be saved, for spotting unsaved changes (ignores React keys). */
const snapshot = (f: Form) =>
  JSON.stringify({ ...f, pests: f.pests.map((p) => [p.en, p.ta, p.bodyEn, p.bodyTa, p.image, p.active, p.spray]) });

/** Text as the server stores it, so the form matches after a save. */
const tidy = (v: string) => v.replace(/\s+/g, " ").trim();
const tidyLines = (v: string) => v.split(/\r?\n/).map(tidy).filter(Boolean).join("\n");
function tidied(f: Form): Form {
  return {
    ...f,
    nameEn: tidy(f.nameEn),
    nameTa: tidy(f.nameTa),
    windowEn: tidy(f.windowEn),
    windowTa: tidy(f.windowTa),
    bodyEn: tidyLines(f.bodyEn),
    bodyTa: tidyLines(f.bodyTa),
    pestsTitleEn: tidy(f.pestsTitleEn),
    pestsTitleTa: tidy(f.pestsTitleTa),
    pests: f.pests.map((p) => ({ ...p, en: tidy(p.en), ta: tidy(p.ta), bodyEn: tidyLines(p.bodyEn), bodyTa: tidyLines(p.bodyTa) })),
  };
}

export function StageEditor({
  canEdit,
  cropId,
  cropName,
  sprayGuide,
  stage,
}: {
  canEdit: boolean;
  cropId: number;
  cropName: string;
  cropSlug: string;
  sprayGuide: SpraySection[];
  stage: Stage;
}) {
  const t = useFieldText();
  const c = t.cropCal;
  const router = useRouter();
  const [form, setForm] = useState<Form>(() => toForm(stage));
  const [savedSnap, setSavedSnap] = useState(() => snapshot(toForm(stage)));
  const [seen, setSeen] = useState(stage.updatedAt);
  const [title, setTitle] = useState(stage.nameEn);
  const [pending, start] = useTransition();
  const [filling, setFilling] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const dirty = useMemo(() => snapshot(form) !== savedSnap, [form, savedSnap]);
  useUnsavedWarning(dirty, c.leaveWarning);
  const ro = !canEdit;

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const setPest = (i: number, patch: Partial<PestForm>) => setForm((f) => ({ ...f, pests: replaceAt(f.pests, i, { ...f.pests[i]!, ...patch }) }));

  function save() {
    setError("");
    setNotice("");
    const input = {
      ...form,
      pests: form.pests.map((p) => ({ en: p.en, ta: p.ta, bodyEn: p.bodyEn, bodyTa: p.bodyTa, image: p.image, active: p.active, spray: p.spray })),
    };
    start(async () => {
      try {
        const res = await saveStageAction(cropId, stage.id, input, seen);
        if (!res.ok) {
          setError(res.error);
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        const clean = tidied(form);
        setForm(clean);
        setSavedSnap(snapshot(clean));
        setSeen(res.updatedAt);
        setTitle(clean.nameEn);
        setNotice(c.saved);
        window.scrollTo({ top: 0, behavior: "smooth" });
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.common.somethingWrong);
      }
    });
  }

  async function fill() {
    setFilling(true);
    setError("");
    setNotice("");
    const res = await fillBlankTamil([
      { en: form.nameEn, ta: form.nameTa, set: (v) => set({ nameTa: v }) },
      { en: form.windowEn, ta: form.windowTa, set: (v) => set({ windowTa: v }) },
      { en: form.bodyEn, ta: form.bodyTa, lines: true, set: (v) => set({ bodyTa: v }) },
      { en: form.pestsTitleEn, ta: form.pestsTitleTa, set: (v) => set({ pestsTitleTa: v }) },
      ...form.pests.flatMap((p, i) => [
        { en: p.en, ta: p.ta, set: (v: string) => setPest(i, { ta: v }) },
        { en: p.bodyEn, ta: p.bodyTa, lines: true, set: (v: string) => setPest(i, { bodyTa: v }) },
      ]),
    ]);
    setFilling(false);
    if (res.error) setError(res.error);
    else setNotice(res.filled ? c.filled : c.nothingToFill);
  }

  const pair = (
    id: string,
    labels: [string, string],
    values: [string, string],
    onChange: [(v: string) => void, (v: string) => void],
    opts: { lines?: boolean; max?: number; help?: string } = {}
  ) => (
    <div className="grid gap-3 md:grid-cols-2">
      {(["en", "ta"] as const).map((lang, i) => (
        <div key={lang}>
          <label htmlFor={`${id}-${lang}`} className={labelClass}>{labels[i]}</label>
          {opts.lines ? (
            <textarea id={`${id}-${lang}`} value={values[i]} rows={Math.min(14, Math.max(4, values[i]!.split("\n").length + 1))} className={inputClass} onChange={(e) => onChange[i]!(e.target.value)} />
          ) : (
            <input id={`${id}-${lang}`} value={values[i]} maxLength={opts.max ?? 120} className={inputClass} onChange={(e) => onChange[i]!(e.target.value)} />
          )}
        </div>
      ))}
      {opts.help ? <p className="-mt-1 text-xs text-[#5E6B62] md:col-span-2">{opts.help}</p> : null}
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-4">
      <PageHeader
        back={{ href: `/field/crop-calendar/${cropId}`, label: fmt(c.backToCrop, { name: cropName }) }}
        eyebrow={cropName}
        title={fmt(c.stageTitle, { name: title })}
        description={stage.updatedBy ? fmt(c.lastSaved, { name: stage.updatedBy, when: formatWhen(stage.updatedAt) }) : undefined}
      />
      {error ? <Notice tone="red">{error}</Notice> : null}
      {notice && !error ? <Notice>{notice}</Notice> : null}
      {!canEdit ? <Notice tone="amber">{c.notAllowed}</Notice> : null}

      <section className="space-y-4 rounded-2xl border border-[#1E3317]/10 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#5E6B62]">{fmt(c.appAddress, { slug: stage.key })}</span>
          <label className="flex items-center gap-2 text-sm text-[#1E3317]">
            <input type="checkbox" disabled={ro} checked={form.active} onChange={(e) => set({ active: e.target.checked })} className="h-4 w-4 accent-[#245B3E]" />
            {c.shownBox}
          </label>
        </div>
        <fieldset disabled={ro} className="space-y-4">
          {pair("stage-name", [c.nameEn, c.nameTa], [form.nameEn, form.nameTa], [(v) => set({ nameEn: v }), (v) => set({ nameTa: v })])}
          {pair("stage-window", [c.windowEn, c.windowTa], [form.windowEn, form.windowTa], [(v) => set({ windowEn: v }), (v) => set({ windowTa: v })], { max: 200, help: c.windowHelp })}
          {pair("stage-body", [c.pointsEn, c.pointsTa], [form.bodyEn, form.bodyTa], [(v) => set({ bodyEn: v }), (v) => set({ bodyTa: v })], { lines: true, help: c.pointsHelp })}
        </fieldset>
        <div>
          <span className={labelClass}>{c.photo}</span>
          <PhotoField value={form.image} onChange={(v) => set({ image: v })} disabled={ro} text={c} onError={setError} />
          {canEdit ? <p className="mt-2 text-xs text-[#5E6B62]">{c.photoHelp}</p> : null}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#1E3317]/10 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-[#1E3317]">
          {c.pests} <span className="font-normal text-[#5E6B62]">({form.pests.length})</span>
        </h2>
        <fieldset disabled={ro}>
          {pair("stage-pests-title", [c.pestsTitleEn, c.pestsTitleTa], [form.pestsTitleEn, form.pestsTitleTa], [(v) => set({ pestsTitleEn: v }), (v) => set({ pestsTitleTa: v })], { max: 160 })}
        </fieldset>
        {form.pests.length === 0 ? <p className="text-sm text-[#5E6B62]">{c.noPests}</p> : null}
        {form.pests.map((pest, i) => (
          <div key={pest.uid} className={cn("space-y-3 rounded-xl border border-[#1E3317]/10 bg-[#FAFBF7] p-4", !pest.active && "opacity-70")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#1E3317]">
                {fmt(c.pestNumber, { n: i + 1 })}
                {pest.en ? <span className="ml-2 font-normal text-[#5E6B62]">{pest.en}</span> : null}
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-xs font-medium text-[#1E3317]">
                  <input type="checkbox" disabled={ro} checked={pest.active} onChange={(e) => setPest(i, { active: e.target.checked })} className="h-4 w-4 accent-[#245B3E]" />
                  {c.shownBox}
                </label>
                {canEdit ? (
                  <>
                    <MoveButtons index={i} count={form.pests.length} text={c} onMove={(by) => setForm((f) => ({ ...f, pests: moveItem(f.pests, i, by) }))} />
                    <RemoveButton label={c.removePest} question={c.removePestConfirm} text={c} cancel={t.common.cancel} onConfirm={() => setForm((f) => ({ ...f, pests: removeAt(f.pests, i) }))} />
                  </>
                ) : null}
              </span>
            </div>
            <div className="grid gap-4 md:grid-cols-[auto_1fr]">
              <PhotoField value={pest.image} onChange={(v) => setPest(i, { image: v })} disabled={ro} text={c} onError={setError} />
              <fieldset disabled={ro} className="space-y-3">
                {pair(`${pest.uid}-name`, [c.nameEn, c.nameTa], [pest.en, pest.ta], [(v) => setPest(i, { en: v }), (v) => setPest(i, { ta: v })])}
                {pair(`${pest.uid}-body`, [c.pointsEn, c.pointsTa], [pest.bodyEn, pest.bodyTa], [(v) => setPest(i, { bodyEn: v }), (v) => setPest(i, { bodyTa: v })], { lines: true })}
                {sprayGuide.length ? (
                  <SprayLinkField id={`${pest.uid}-spray`} pestName={pest.en} value={pest.spray} sections={sprayGuide} text={c} onChange={(spray) => setPest(i, { spray })} />
                ) : null}
              </fieldset>
            </div>
          </div>
        ))}
        {canEdit ? (
          <button
            type="button"
            className={buttonClass("secondary", "sm")}
            onClick={() => setForm((f) => ({ ...f, pests: [...f.pests, { uid: uid(), en: "", ta: "", bodyEn: "", bodyTa: "", image: null, active: true, spray: { mode: "auto" } }] }))}
          >
            <Plus aria-hidden /> {c.addPest}
          </button>
        ) : null}
      </section>

      {canEdit ? (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-[#1E3317]/10 bg-white/95 px-5 py-3 shadow-lg backdrop-blur">
          {dirty ? <span className="mr-auto text-xs font-medium text-[#8A6A12]">{c.unsaved}</span> : null}
          <button type="button" className={buttonClass("secondary")} disabled={filling || pending} onClick={() => void fill()}>
            <Languages aria-hidden /> {filling ? c.filling : c.fillTamil}
          </button>
          <button type="button" className={buttonClass("primary")} disabled={pending || !dirty || !form.nameEn.trim()} onClick={save}>
            {pending ? c.saving : c.save}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Which Spray guide entry the app shows when this pest is tapped. Option values: "auto", "none",
 * "s:<section>" (a whole section) and "p:<section>:<entry>" (indexes into the saved Spray guide).
 */
function SprayLinkField({
  id,
  pestName,
  value,
  sections,
  text: c,
  onChange,
}: {
  id: string;
  pestName: string;
  value: SprayLink;
  sections: SpraySection[];
  text: CropText;
  onChange: (link: SprayLink) => void;
}) {
  const automatic = resolvePestSpray({ en: pestName }, sections).ref;
  const name = (ref: NonNullable<typeof automatic>) => (ref.problem ? `${ref.section.title} › ${ref.problem.name}` : fmt(c.sprayAll, { title: ref.section.title }));
  const { ref, broken } = resolvePestSpray({ en: pestName, spray: value }, sections);
  let selected: string = value.mode;
  if (value.mode === "pick" && ref) {
    const si = sections.indexOf(ref.section);
    selected = ref.problem ? `p:${si}:${ref.section.problems.indexOf(ref.problem)}` : `s:${si}`;
  }
  const missing = value.mode === "pick" ? (value.problem ?? fmt(c.sprayAll, { title: value.section })) : "";
  const choose = (v: string) => {
    if (v === "auto" || v === "none") return onChange({ mode: v });
    const [kind, si, pi] = v.split(":");
    const section = sections[Number(si)];
    if (!section) return;
    if (kind === "s") return onChange({ mode: "pick", section: section.id, problem: null });
    const problem = section.problems[Number(pi)];
    if (problem) onChange({ mode: "pick", section: section.id, problem: problem.name });
  };
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{c.sprayLink}</label>
      <select id={id} value={broken ? "broken" : selected} className={inputClass} onChange={(e) => choose(e.target.value)}>
        <option value="auto">{automatic ? fmt(c.sprayAuto, { name: name(automatic) }) : c.sprayAutoNone}</option>
        <option value="none">{c.sprayNone}</option>
        {broken ? <option value="broken" disabled>{fmt(c.sprayBrokenOption, { name: missing })}</option> : null}
        {sections.map((section, si) => (
          <optgroup key={`${si}-${section.id}`} label={section.title || section.id}>
            <option value={`s:${si}`}>{fmt(c.sprayAll, { title: section.title })}</option>
            {section.problems.map((problem, pi) => (
              <option key={`${pi}-${problem.name}`} value={`p:${si}:${pi}`}>
                {section.title} › {problem.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {broken ? <p className="mt-1 text-xs font-medium text-[#8E3B34]">{fmt(c.sprayBroken, { name: missing })}</p> : <p className="mt-1 text-xs text-[#5E6B62]">{c.sprayLinkHelp}</p>}
    </div>
  );
}
