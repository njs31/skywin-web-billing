"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Plus, X } from "lucide-react";
import { saveSprayGuideAction } from "@/lib/actions/field-crop-calendar";
import { Notice, buttonClass, inputClass, labelClass } from "@/components/field/kit";
import { useFieldText } from "@/components/field/lang";
import { ProductPicker } from "@/components/field/product-picker";
import { sprayUseKey, type SpraySection } from "@/lib/field-crop-calendar-rules";
import { fmt } from "@/lib/field-i18n";
import { cn } from "@/lib/utils";
import { MoveButtons, RemoveButton, moveItem, removeAt, replaceAt, type CropText } from "../shared";

const KINDS = ["insects", "diseases", "weeds"] as const;
type Kind = (typeof KINDS)[number] | "other";

type Brand = { uid: string; company: string; name: string; productIds: number[] };
type Chemical = { uid: string; name: string; dose: string; note: string; brands: Brand[] };
type Problem = { uid: string; name: string; symptoms: string; stage: string; chemicals: Chemical[] };
type Section = { uid: string; kind: Kind; id: string; title: string; problems: Problem[] };

let counter = 0;
const uid = () => `n${++counter}`;

function toModel(sections: SpraySection[]): Section[] {
  return sections.map((s) => ({
    uid: uid(),
    kind: (KINDS as readonly string[]).includes(s.id) ? (s.id as Kind) : "other",
    id: s.id,
    title: s.title,
    problems: s.problems.map((p) => ({
      uid: uid(),
      name: p.name,
      symptoms: p.symptoms,
      stage: p.stage,
      chemicals: p.chemicals.map((c) => ({
        uid: uid(),
        name: c.name,
        dose: c.dose,
        note: c.note ?? "",
        brands: c.brands.map((b) => ({ uid: uid(), company: b.company, name: b.name, productIds: b.productIds ?? [] })),
      })),
    })),
  }));
}

function toSaved(model: Section[]): SpraySection[] {
  return model.map((s) => ({
    id: s.kind === "other" ? s.id : s.kind,
    title: s.title,
    problems: s.problems.map((p) => ({
      name: p.name,
      symptoms: p.symptoms,
      stage: p.stage,
      chemicals: p.chemicals.map((c) => ({
        name: c.name,
        dose: c.dose,
        note: c.note,
        brands: c.brands.map((b) => ({ company: b.company, name: b.name, productIds: b.productIds })),
      })),
    })),
  }));
}

function kindLabel(kind: Kind, c: CropText) {
  return kind === "insects" ? c.kindInsects : kind === "diseases" ? c.kindDiseases : kind === "weeds" ? c.kindWeeds : c.kindOther;
}
const ENGLISH_TITLE: Record<(typeof KINDS)[number], string> = { insects: "Insects", diseases: "Diseases", weeds: "Weeds" };

export function SprayGuideEditor({
  cropId,
  canEdit,
  initial,
  seen: initialSeen,
  productNames,
  uses,
  onDirty,
}: {
  cropId: number;
  canEdit: boolean;
  initial: SpraySection[];
  seen: string;
  productNames: Record<number, string>;
  /** Where the app shows each saved entry (by `sprayUseKey`). */
  uses: Record<string, string[]>;
  onDirty: (dirty: boolean) => void;
}) {
  const t = useFieldText();
  const c = t.cropCal;
  const router = useRouter();
  const [sections, setSections] = useState<Section[]>(() => toModel(initial));
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(toSaved(toModel(initial))));
  const [seen, setSeen] = useState(initialSeen);
  const [names, setNames] = useState<Record<number, string>>(productNames);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const top = useRef<HTMLDivElement>(null);

  const dirty = useMemo(() => JSON.stringify(toSaved(sections)) !== savedJson, [sections, savedJson]);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const ro = !canEdit;
  const cancel = t.common.cancel;

  // ---- updates -------------------------------------------------------------------------------
  const setSection = (si: number, patch: Partial<Section>) => setSections((all) => replaceAt(all, si, { ...all[si]!, ...patch }));
  const setProblems = (si: number, fn: (list: Problem[]) => Problem[]) =>
    setSections((all) => replaceAt(all, si, { ...all[si]!, problems: fn(all[si]!.problems) }));
  const setProblem = (si: number, pi: number, patch: Partial<Problem>) => setProblems(si, (list) => replaceAt(list, pi, { ...list[pi]!, ...patch }));
  const setChemicals = (si: number, pi: number, fn: (list: Chemical[]) => Chemical[]) =>
    setProblems(si, (list) => replaceAt(list, pi, { ...list[pi]!, chemicals: fn(list[pi]!.chemicals) }));
  const setChemical = (si: number, pi: number, ci: number, patch: Partial<Chemical>) =>
    setChemicals(si, pi, (list) => replaceAt(list, ci, { ...list[ci]!, ...patch }));
  const setBrands = (si: number, pi: number, ci: number, fn: (list: Brand[]) => Brand[]) =>
    setChemicals(si, pi, (list) => replaceAt(list, ci, { ...list[ci]!, brands: fn(list[ci]!.brands) }));
  const setBrand = (si: number, pi: number, ci: number, bi: number, patch: Partial<Brand>) =>
    setBrands(si, pi, ci, (list) => replaceAt(list, bi, { ...list[bi]!, ...patch }));

  function save() {
    setError("");
    setNotice("");
    const payload = toSaved(sections);
    start(async () => {
      try {
        const res = await saveSprayGuideAction(cropId, payload, seen);
        if (!res.ok) {
          setError(res.error);
          top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        setSeen(res.sprayUpdatedAt);
        // Show exactly what was stored (trimmed text, tidied ids).
        const model = toModel(res.sections);
        setSections(model);
        setSavedJson(JSON.stringify(toSaved(model)));
        setNotice(c.saved);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.common.somethingWrong);
      }
    });
  }

  const toggle = (key: string) => setOpen((o) => ({ ...o, [key]: !o[key] }));

  return (
    <div ref={top} className="space-y-4">
      <p className="text-sm text-[#5E6B62]">{c.sprayIntro}</p>
      {error ? <Notice tone="red">{error}</Notice> : null}
      {notice && !error ? <Notice>{notice}</Notice> : null}
      {sections.length === 0 ? <Notice tone="amber">{c.noSpray}</Notice> : null}

      {sections.map((section, si) => (
        <section key={section.uid} className="rounded-2xl border border-[#1E3317]/10 bg-white shadow-sm">
          <div className="flex flex-wrap items-end gap-3 border-b border-[#1E3317]/8 bg-[#F4F8EF] px-5 py-3">
            <div>
              <label className={labelClass} htmlFor={`${section.uid}-kind`}>{c.sectionKind}</label>
              <select
                id={`${section.uid}-kind`}
                disabled={ro}
                value={section.kind}
                className={cn(inputClass, "w-52")}
                onChange={(e) => {
                  const kind = e.target.value as Kind;
                  setSection(si, kind === "other" ? { kind, id: "", title: "" } : { kind, id: kind, title: ENGLISH_TITLE[kind] });
                }}
              >
                {[...KINDS, "other" as const].map((k) => (
                  <option key={k} value={k}>
                    {kindLabel(k, c)}
                  </option>
                ))}
              </select>
            </div>
            {section.kind === "other" ? (
              <div className="min-w-48 flex-1">
                <label className={labelClass} htmlFor={`${section.uid}-title`}>{c.sectionTitle}</label>
                <input id={`${section.uid}-title`} disabled={ro} value={section.title} maxLength={160} className={inputClass} onChange={(e) => setSection(si, { title: e.target.value })} />
              </div>
            ) : (
              <div className="flex-1" />
            )}
            {canEdit ? (
              <div className="flex flex-wrap items-center gap-2">
                <MoveButtons index={si} count={sections.length} text={c} onMove={(by) => setSections((all) => moveItem(all, si, by))} />
                <RemoveButton label={c.removeSection} question={c.removeConfirm} text={c} cancel={cancel} onConfirm={() => setSections((all) => removeAt(all, si))} />
              </div>
            ) : null}
          </div>

          <div className="space-y-3 p-4">
            {section.problems.map((problem, pi) => {
              const isOpen = !!open[problem.uid];
              const shownUnder = uses[sprayUseKey(section.kind === "other" ? section.id : section.kind, problem.name)];
              return (
                <div key={problem.uid} className="rounded-xl border border-[#1E3317]/10">
                  <div className="flex flex-wrap items-center gap-2 px-4 py-2">
                    <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold text-[#1E3317]" onClick={() => toggle(problem.uid)} aria-expanded={isOpen}>
                      {isOpen ? <ChevronDown className="h-4 w-4 shrink-0" aria-hidden /> : <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />}
                      <span className="truncate">{problem.name || `${c.problem} ${pi + 1}`}</span>
                      <span className="shrink-0 text-xs font-normal text-[#5E6B62]">
                        · {problem.chemicals.length} {c.chemical.toLowerCase()}
                      </span>
                    </button>
                    {canEdit ? (
                      <>
                        <MoveButtons index={pi} count={section.problems.length} text={c} onMove={(by) => setProblems(si, (list) => moveItem(list, pi, by))} />
                        <RemoveButton label={c.removeProblem} question={c.removeConfirm} text={c} cancel={cancel} onConfirm={() => setProblems(si, (list) => removeAt(list, pi))} />
                      </>
                    ) : null}
                    <p className={cn("w-full pl-6 text-xs", shownUnder ? "text-[#5E6B62]" : "font-medium text-[#8A6A12]")}>
                      {shownUnder ? fmt(c.shownUnder, { list: shownUnder.join(", ") }) : c.notShown}
                    </p>
                  </div>
                  {isOpen ? (
                    <fieldset disabled={ro} className="space-y-4 border-t border-[#1E3317]/8 px-4 py-4">
                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label className={labelClass} htmlFor={`${problem.uid}-name`}>{c.problemName}</label>
                          <input id={`${problem.uid}-name`} value={problem.name} maxLength={120} className={inputClass} onChange={(e) => setProblem(si, pi, { name: e.target.value })} />
                        </div>
                        <div>
                          <label className={labelClass} htmlFor={`${problem.uid}-stage`}>{c.problemStage}</label>
                          <input id={`${problem.uid}-stage`} value={problem.stage} maxLength={200} className={inputClass} onChange={(e) => setProblem(si, pi, { stage: e.target.value })} />
                        </div>
                        <div className="md:col-span-2">
                          <label className={labelClass} htmlFor={`${problem.uid}-sym`}>{c.symptoms}</label>
                          <textarea id={`${problem.uid}-sym`} value={problem.symptoms} rows={2} maxLength={2000} className={inputClass} onChange={(e) => setProblem(si, pi, { symptoms: e.target.value })} />
                        </div>
                      </div>

                      {problem.chemicals.map((chem, ci) => (
                        <div key={chem.uid} className="space-y-3 rounded-xl border border-[#1E3317]/10 bg-[#FAFBF7] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wide text-[#3E5E2F]">
                              {c.chemical} {ci + 1}
                            </span>
                            {canEdit ? (
                              <span className="flex flex-wrap items-center gap-2">
                                <MoveButtons index={ci} count={problem.chemicals.length} text={c} onMove={(by) => setChemicals(si, pi, (list) => moveItem(list, ci, by))} />
                                <RemoveButton label={c.removeChemical} question={c.removeConfirm} text={c} cancel={cancel} onConfirm={() => setChemicals(si, pi, (list) => removeAt(list, ci))} />
                              </span>
                            ) : null}
                          </div>
                          <div className="grid gap-3 md:grid-cols-3">
                            <div>
                              <label className={labelClass} htmlFor={`${chem.uid}-name`}>{c.chemicalName}</label>
                              <input id={`${chem.uid}-name`} value={chem.name} maxLength={120} className={inputClass} onChange={(e) => setChemical(si, pi, ci, { name: e.target.value })} />
                            </div>
                            <div>
                              <label className={labelClass} htmlFor={`${chem.uid}-dose`}>{c.dose}</label>
                              <input id={`${chem.uid}-dose`} value={chem.dose} maxLength={120} className={inputClass} onChange={(e) => setChemical(si, pi, ci, { dose: e.target.value })} />
                            </div>
                            <div>
                              <label className={labelClass} htmlFor={`${chem.uid}-note`}>{c.note}</label>
                              <input id={`${chem.uid}-note`} value={chem.note} maxLength={2000} className={inputClass} onChange={(e) => setChemical(si, pi, ci, { note: e.target.value })} />
                            </div>
                          </div>

                          <div className="space-y-2">
                            {chem.brands.map((brand, bi) => (
                              <div key={brand.uid} className="space-y-2 rounded-lg border border-[#1E3317]/8 bg-white p-3">
                                <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                                  <div>
                                    <label className={labelClass} htmlFor={`${brand.uid}-co`}>{c.company}</label>
                                    <input id={`${brand.uid}-co`} value={brand.company} maxLength={120} className={inputClass} onChange={(e) => setBrand(si, pi, ci, bi, { company: e.target.value })} />
                                  </div>
                                  <div>
                                    <label className={labelClass} htmlFor={`${brand.uid}-name`}>{c.brandName}</label>
                                    <input id={`${brand.uid}-name`} value={brand.name} maxLength={120} className={inputClass} onChange={(e) => setBrand(si, pi, ci, bi, { name: e.target.value })} />
                                  </div>
                                  {canEdit ? (
                                    <div className="flex flex-wrap items-end gap-2">
                                      <MoveButtons index={bi} count={chem.brands.length} text={c} onMove={(by) => setBrands(si, pi, ci, (list) => moveItem(list, bi, by))} />
                                      <RemoveButton label={c.removeBrand} question={c.removeConfirm} text={c} cancel={cancel} onConfirm={() => setBrands(si, pi, ci, (list) => removeAt(list, bi))} />
                                    </div>
                                  ) : null}
                                </div>
                                <div>
                                  <span className={labelClass}>{c.linkedProducts}</span>
                                  {brand.productIds.length === 0 ? <p className="text-xs text-[#5E6B62]">{c.noLinked}</p> : null}
                                  <ul className="flex flex-wrap gap-2">
                                    {brand.productIds.map((pid) => (
                                      <li key={pid} className="flex items-center gap-1 rounded-full border border-[#1E3317]/10 bg-[#F4F8EF] px-3 py-1 text-xs text-[#1E3317]">
                                        {names[pid] ?? `#${pid}`} <span className="text-[#5E6B62]">#{pid}</span>
                                        {canEdit ? (
                                          <button
                                            type="button"
                                            aria-label={c.unlink}
                                            title={c.unlink}
                                            className="ml-1 rounded-full p-0.5 hover:bg-[#1E3317]/10"
                                            onClick={() => setBrand(si, pi, ci, bi, { productIds: brand.productIds.filter((x) => x !== pid) })}
                                          >
                                            <X className="h-3 w-3" aria-hidden />
                                          </button>
                                        ) : null}
                                      </li>
                                    ))}
                                  </ul>
                                  {canEdit ? (
                                    <div className="mt-2 max-w-xl">
                                      <ProductPicker
                                        id={`${brand.uid}-pick`}
                                        value={null}
                                        onChange={(picked) => {
                                          if (!picked) return;
                                          setNames((n) => ({ ...n, [picked.id]: picked.name }));
                                          if (!brand.productIds.includes(picked.id)) setBrand(si, pi, ci, bi, { productIds: [...brand.productIds, picked.id] });
                                        }}
                                        text={{ placeholder: c.productPh, search: c.productSearch, none: c.productNone, pick: c.productPick, clear: c.productClear }}
                                      />
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            ))}
                            {canEdit ? (
                              <button
                                type="button"
                                className={buttonClass("secondary", "sm")}
                                onClick={() => setBrands(si, pi, ci, (list) => [...list, { uid: uid(), company: "", name: "", productIds: [] }])}
                              >
                                <Plus aria-hidden /> {c.addBrand}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                      {canEdit ? (
                        <button
                          type="button"
                          className={buttonClass("secondary", "sm")}
                          onClick={() => setChemicals(si, pi, (list) => [...list, { uid: uid(), name: "", dose: "", note: "", brands: [] }])}
                        >
                          <Plus aria-hidden /> {c.addChemical}
                        </button>
                      ) : null}
                    </fieldset>
                  ) : null}
                </div>
              );
            })}
            {canEdit ? (
              <button
                type="button"
                className={buttonClass("secondary", "sm")}
                onClick={() => {
                  const fresh: Problem = { uid: uid(), name: "", symptoms: "", stage: "", chemicals: [] };
                  setProblems(si, (list) => [...list, fresh]);
                  setOpen((o) => ({ ...o, [fresh.uid]: true }));
                }}
              >
                <Plus aria-hidden /> {c.addProblem}
              </button>
            ) : null}
          </div>
        </section>
      ))}

      {canEdit ? (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1E3317]/10 bg-white/95 px-5 py-3 shadow-lg backdrop-blur">
          <button
            type="button"
            className={buttonClass("secondary")}
            onClick={() => {
              const used = new Set(sections.map((s) => s.kind));
              const kind = KINDS.find((k) => !used.has(k));
              setSections((all) => [...all, kind ? { uid: uid(), kind, id: kind, title: ENGLISH_TITLE[kind], problems: [] } : { uid: uid(), kind: "other", id: "", title: "", problems: [] }]);
            }}
          >
            <Plus aria-hidden /> {c.addSection}
          </button>
          <span className="flex items-center gap-3">
            {dirty ? <span className="text-xs font-medium text-[#8A6A12]">{c.unsaved}</span> : null}
            <button type="button" className={buttonClass("primary")} disabled={pending || !dirty} onClick={save}>
              {pending ? c.saving : c.saveGuide}
            </button>
          </span>
        </div>
      ) : null}
    </div>
  );
}
