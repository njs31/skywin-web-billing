"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Layers, Pencil, Plus, Trash2, X } from "lucide-react";
import { deleteFieldVariantGroup, saveFieldVariantGroup, searchFieldVariantProducts } from "@/lib/actions/field-variants";
import { Badge, EmptyState, Notice, PageHeader, Panel, buttonClass, inputClass, labelClass } from "@/components/field/kit";
import { Modal } from "@/components/field/modal";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import { cn } from "@/lib/utils";

type Member = { productId: number; value1: string; value2: string | null; name: string; sku: string | null; stock: number; active?: boolean };
export type VariantGroupRow = { id: number; title: string; option1Name: string; option2Name: string | null; members: Member[] };
type Draft = { title: string; option1Name: string; option2Name: string; members: Member[] };
type Found = Awaited<ReturnType<typeof searchFieldVariantProducts>>[number];

export function VariantsDesk({ canEdit, groups }: { canEdit: boolean; groups: VariantGroupRow[] }) {
  const t = useFieldText();
  const v = t.variants;
  const router = useRouter();
  const [editing, setEditing] = useState<{ id: number | null; draft: Draft } | null>(null);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!editing || query.trim().length < 2) {
      setFound([]);
      return;
    }
    let alive = true;
    setSearching(true);
    const id = setTimeout(() => {
      searchFieldVariantProducts(query)
        .then((rows) => alive && setFound(rows))
        .catch(() => alive && setFound([]))
        .finally(() => alive && setSearching(false));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [query, editing]);

  function run(fn: () => Promise<unknown>, done: string, after?: () => void) {
    setError("");
    setFormError("");
    setNotice("");
    start(async () => {
      try {
        await fn();
        setNotice(done);
        after?.();
        router.refresh();
      } catch (err) {
        const msg = err instanceof Error ? err.message : t.common.somethingWrong;
        if (editing) setFormError(msg);
        else setError(msg);
      }
    });
  }

  function open(row: VariantGroupRow | null) {
    setFormError("");
    setQuery("");
    setEditing(
      row
        ? { id: row.id, draft: { title: row.title, option1Name: row.option1Name, option2Name: row.option2Name ?? "", members: row.members } }
        : { id: null, draft: { title: "", option1Name: "Pack size", option2Name: "", members: [] } }
    );
  }

  const draft = editing?.draft;
  const set = (patch: Partial<Draft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...patch } } : e));
  const setMember = (i: number, patch: Partial<Member>) =>
    set({ members: (draft?.members ?? []).map((m, n) => (n === i ? { ...m, ...patch } : m)) });
  const move = (i: number, by: number) => {
    const list = [...(draft?.members ?? [])];
    const j = i + by;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set({ members: list });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={v.title}
        description={v.subtitle}
        actions={
          canEdit ? (
            <button type="button" className={buttonClass("primary")} onClick={() => open(null)}>
              <Plus aria-hidden /> {v.add}
            </button>
          ) : null
        }
      />
      {!canEdit ? <Notice tone="amber">{v.readOnly}</Notice> : null}
      {error ? <Notice tone="red">{error}</Notice> : null}
      {notice && !error ? <Notice tone="green">{notice}</Notice> : null}

      <Panel title={<span className="inline-flex items-center gap-2"><Layers className="h-4 w-4" aria-hidden /> {v.title}</span>} bodyClassName="p-0">
        {groups.length === 0 ? (
          <EmptyState icon={<Layers />} title={v.empty} body={v.emptyHelp} />
        ) : (
          <ul>
            {groups.map((g) => (
              <li key={g.id} className="flex flex-col gap-3 border-t border-[#1E3317]/8 px-4 py-4 first:border-t-0 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#1E3317]">
                    {g.title} <Badge tone="lime">{fmt(v.members, { n: g.members.length })}</Badge>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {g.members.map((m) => (
                      <span key={m.productId} className="rounded-xl border border-[#1E3317]/12 bg-[#FAFBF7] px-2.5 py-1 text-xs text-[#3E5E2F]" title={m.name}>
                        <strong className="text-[#1E3317]">{m.value1}</strong>
                        {m.value2 ? ` · ${m.value2}` : ""} · {fmt(v.stock, { n: m.stock })}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-[#5E6B62]">
                    {g.option1Name}
                    {g.option2Name ? ` · ${g.option2Name}` : ""}
                  </p>
                </div>
                {canEdit ? (
                  <div className="flex items-center gap-2">
                    <button type="button" className={buttonClass("secondary", "sm")} onClick={() => open(g)}>
                      <Pencil aria-hidden /> {t.common.edit}
                    </button>
                    <button
                      type="button"
                      className={buttonClass("danger", "sm")}
                      aria-label={`${t.common.delete} ${g.title}`}
                      disabled={pending}
                      onClick={() => {
                        if (window.confirm(fmt(v.confirmDelete, { title: g.title }))) run(() => deleteFieldVariantGroup(g.id), v.deletedMsg);
                      }}
                    >
                      <Trash2 aria-hidden />
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {editing && draft ? (
        <Modal wide title={editing.id ? v.editTitle : v.newTitle} onClose={() => setEditing(null)} busy={pending} closeLabel={t.common.close}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const id = editing.id;
              run(
                () =>
                  saveFieldVariantGroup(id, {
                    title: draft.title,
                    option1Name: draft.option1Name,
                    option2Name: draft.option2Name,
                    members: draft.members.map((m) => ({ productId: m.productId, value1: m.value1, value2: m.value2 })),
                  }),
                v.savedMsg,
                () => setEditing(null)
              );
            }}
          >
            {formError ? <Notice tone="red">{formError}</Notice> : null}
            <div>
              <label htmlFor="vg-title" className={labelClass}>{v.groupTitle}</label>
              <input id="vg-title" required value={draft.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} className={inputClass} />
              <p className="mt-1 text-xs text-[#5E6B62]">{v.groupTitleHelp}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="vg-o1" className={labelClass}>{v.option1}</label>
                <input id="vg-o1" value={draft.option1Name} maxLength={30} onChange={(e) => set({ option1Name: e.target.value })} className={inputClass} />
                <p className="mt-1 text-xs text-[#5E6B62]">{v.option1Help}</p>
              </div>
              <div>
                <label htmlFor="vg-o2" className={labelClass}>{v.option2}</label>
                <input id="vg-o2" value={draft.option2Name} maxLength={30} onChange={(e) => set({ option2Name: e.target.value })} className={inputClass} />
                <p className="mt-1 text-xs text-[#5E6B62]">{v.option2Help}</p>
              </div>
            </div>

            <fieldset className="space-y-2 rounded-2xl border border-[#1E3317]/10 p-4">
              <legend className="px-1 text-xs font-semibold text-[#3E5E2F]">{v.products}</legend>
              <p className="text-xs text-[#5E6B62]">{v.smallestFirst}</p>
              {draft.members.map((m, i) => (
                <div key={m.productId} className="grid items-center gap-2 rounded-xl bg-[#FAFBF7] p-2 sm:grid-cols-[minmax(0,1fr)_8rem_8rem_auto]">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#1E3317]" title={m.name}>{m.name}</p>
                    <p className="text-xs text-[#5E6B62]">
                      {m.sku ?? ""} · {fmt(v.stock, { n: m.stock })}
                    </p>
                  </div>
                  <input
                    aria-label={`${draft.option1Name || v.option1} – ${m.name}`}
                    placeholder={draft.option1Name || v.option1}
                    value={m.value1}
                    maxLength={30}
                    onChange={(e) => setMember(i, { value1: e.target.value })}
                    className={inputClass}
                  />
                  {draft.option2Name.trim() ? (
                    <input
                      aria-label={`${draft.option2Name} – ${m.name}`}
                      placeholder={draft.option2Name}
                      value={m.value2 ?? ""}
                      maxLength={30}
                      onChange={(e) => setMember(i, { value2: e.target.value })}
                      className={inputClass}
                    />
                  ) : (
                    <span className="hidden sm:block" />
                  )}
                  <div className="flex gap-1">
                    <button type="button" className={buttonClass("ghost", "sm")} aria-label={`${v.order} ↑`} onClick={() => move(i, -1)} disabled={i === 0}>
                      <ArrowUp aria-hidden />
                    </button>
                    <button type="button" className={buttonClass("ghost", "sm")} aria-label={`${v.order} ↓`} onClick={() => move(i, 1)} disabled={i === draft.members.length - 1}>
                      <ArrowDown aria-hidden />
                    </button>
                    <button
                      type="button"
                      className={buttonClass("ghost", "sm")}
                      aria-label={`${t.common.remove} ${m.name}`}
                      onClick={() => set({ members: draft.members.filter((x) => x.productId !== m.productId) })}
                    >
                      <X aria-hidden />
                    </button>
                  </div>
                </div>
              ))}
              {draft.members.length < 2 ? <p className="text-xs font-semibold text-[#8A5A00]">{v.needTwo}</p> : null}

              <div className="pt-2">
                <label htmlFor="vg-search" className={labelClass}>{v.addProduct}</label>
                <input
                  id="vg-search"
                  value={query}
                  placeholder={v.searchProducts}
                  onChange={(e) => setQuery(e.target.value)}
                  className={inputClass}
                  autoComplete="off"
                />
                {query.trim().length >= 2 ? (
                  <ul className="mt-2 max-h-60 overflow-y-auto rounded-xl border border-[#1E3317]/10">
                    {searching && !found.length ? <li className="px-3 py-2 text-sm text-[#5E6B62]">{t.common.loading}</li> : null}
                    {!searching && !found.length ? <li className="px-3 py-2 text-sm text-[#5E6B62]">{v.noMatches}</li> : null}
                    {found.map((p) => {
                      const added = draft.members.some((m) => m.productId === p.productId);
                      const elsewhere = p.groupId != null && p.groupId !== editing.id;
                      return (
                        <li key={p.productId} className="border-t border-[#1E3317]/8 first:border-t-0">
                          <button
                            type="button"
                            disabled={added || elsewhere}
                            onClick={() =>
                              set({
                                members: [
                                  ...draft.members,
                                  { productId: p.productId, name: p.name, sku: p.sku, stock: p.stock, value1: p.suggested, value2: null },
                                ],
                              })
                            }
                            className={cn("flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-[#F4F8EF] disabled:opacity-50")}
                          >
                            <span className="min-w-0">
                              <span className="block truncate font-semibold text-[#1E3317]">{p.name}</span>
                              <span className="text-xs text-[#5E6B62]">
                                {p.sku ?? ""} · {fmt(v.stock, { n: p.stock })}
                                {elsewhere ? ` · ${fmt(v.inAnotherGroup, { group: p.groupTitle ?? "" })}` : ""}
                              </span>
                            </span>
                            {!added && !elsewhere ? <Plus className="h-4 w-4 shrink-0 text-[#245B3E]" aria-hidden /> : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </fieldset>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className={buttonClass("secondary")} onClick={() => setEditing(null)} disabled={pending}>
                {t.common.cancel}
              </button>
              <button type="submit" className={buttonClass("primary")} disabled={pending || draft.members.length < 2}>
                {pending ? t.common.saving : v.save}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
