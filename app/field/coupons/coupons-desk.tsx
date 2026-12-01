"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, TicketPercent, Trash2 } from "lucide-react";
import { deleteFieldCoupon, saveFieldCoupon, setFieldCouponActive } from "@/lib/actions/field-coupons";
import { Badge, EmptyState, Notice, PageHeader, Panel, Switch, buttonClass, inputClass, labelClass } from "@/components/field/kit";
import { Modal } from "@/components/field/modal";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import { cn } from "@/lib/utils";

export type CouponRow = {
  id: number;
  code: string;
  label: string;
  kind: "percent" | "flat";
  value: number;
  minCart: number;
  maxDiscount: number | null;
  categorySlugs: string[];
  startsAt: string | null;
  endsAt: string | null;
  maxUses: number | null;
  oncePerCustomer: boolean;
  active: boolean;
  uses: number;
  saved: number;
};

type Draft = {
  code: string;
  label: string;
  kind: "percent" | "flat";
  value: string;
  minCart: string;
  maxDiscount: string;
  categorySlugs: string[];
  startsAt: string;
  endsAt: string;
  maxUses: string;
  oncePerCustomer: boolean;
  active: boolean;
};

const EMPTY: Draft = {
  code: "",
  label: "",
  kind: "percent",
  value: "",
  minCart: "0",
  maxDiscount: "",
  categorySlugs: [],
  startsAt: "",
  endsAt: "",
  maxUses: "",
  oncePerCustomer: false,
  active: true,
};

/** yyyy-mm-dd in India time, for <input type="date">. */
function dayIn(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

const showDay = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const rupees = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export function CouponsDesk({
  canEdit,
  coupons,
  categories,
}: {
  canEdit: boolean;
  coupons: CouponRow[];
  categories: Array<{ slug: string; title: string }>;
}) {
  const t = useFieldText();
  const c = t.coupons;
  const router = useRouter();
  const [editing, setEditing] = useState<{ id: number | null; draft: Draft } | null>(null);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, start] = useTransition();
  const titleOf = new Map(categories.map((cat) => [cat.slug, cat.title]));
  const now = Date.now();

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

  function open(row: CouponRow | null) {
    setFormError("");
    setEditing(
      row
        ? {
            id: row.id,
            draft: {
              code: row.code,
              label: row.label,
              kind: row.kind,
              value: String(row.value),
              minCart: String(row.minCart),
              maxDiscount: row.maxDiscount == null ? "" : String(row.maxDiscount),
              categorySlugs: row.categorySlugs,
              startsAt: dayIn(row.startsAt),
              endsAt: dayIn(row.endsAt),
              maxUses: row.maxUses == null ? "" : String(row.maxUses),
              oncePerCustomer: row.oncePerCustomer,
              active: row.active,
            },
          }
        : { id: null, draft: { ...EMPTY } }
    );
  }

  function status(row: CouponRow) {
    if (!row.active) return <Badge tone="grey">{c.off}</Badge>;
    if (row.endsAt && new Date(row.endsAt).getTime() < now) return <Badge tone="amber">{c.expired}</Badge>;
    if (row.startsAt && new Date(row.startsAt).getTime() > now) return <Badge tone="blue">{fmt(c.scheduled, { date: showDay(row.startsAt) })}</Badge>;
    if (row.maxUses != null && row.uses >= row.maxUses) return <Badge tone="amber">{fmt(c.usedOf, { n: row.uses, max: row.maxUses })}</Badge>;
    return <Badge tone="green">{c.active}</Badge>;
  }

  const draft = editing?.draft;
  const set = (patch: Partial<Draft>) => setEditing((e) => (e ? { ...e, draft: { ...e.draft, ...patch } } : e));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={c.title}
        description={c.subtitle}
        actions={
          canEdit ? (
            <button type="button" className={buttonClass("primary")} onClick={() => open(null)}>
              <Plus aria-hidden /> {c.add}
            </button>
          ) : null
        }
      />
      {!canEdit ? <Notice tone="amber">{c.readOnly}</Notice> : null}
      {error ? <Notice tone="red">{error}</Notice> : null}
      {notice && !error ? <Notice tone="green">{notice}</Notice> : null}

      <Panel title={<span className="inline-flex items-center gap-2"><TicketPercent className="h-4 w-4" aria-hidden /> {c.title}</span>} bodyClassName="p-0">
        {coupons.length === 0 ? (
          <EmptyState icon={<TicketPercent />} title={c.empty} body={c.emptyHelp} />
        ) : (
          <ul>
            {coupons.map((row) => (
              <li key={row.id} className="flex flex-col gap-3 border-t border-[#1E3317]/8 px-4 py-4 first:border-t-0 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-[#1E3317] px-2 py-0.5 font-mono text-sm font-bold tracking-wide text-[#C6E26A]">{row.code}</span>
                    <span className="font-semibold text-[#1E3317]">{row.label}</span>
                    {status(row)}
                  </div>
                  <p className="text-sm text-[#3E5E2F]">
                    <strong>{row.kind === "percent" ? `${rupees(row.value)}%` : `₹${rupees(row.value)}`}</strong>
                    {row.kind === "percent" && row.maxDiscount != null ? ` · ${fmt(c.upTo, { amount: rupees(row.maxDiscount) })}` : ""}
                    {row.minCart > 0 ? ` · ${fmt(c.minimum, { amount: rupees(row.minCart) })}` : ""}
                    {" · "}
                    {row.categorySlugs.map((slug) => titleOf.get(slug) ?? slug).join(", ")}
                  </p>
                  <p className="text-xs text-[#5E6B62]">
                    {row.endsAt ? fmt(c.until, { date: showDay(row.endsAt) }) : c.allTime}
                    {" · "}
                    {row.maxUses != null ? fmt(c.usedOf, { n: row.uses, max: row.maxUses }) : fmt(c.used, { n: row.uses })}
                    {row.saved > 0 ? ` · ${fmt(c.saved, { amount: rupees(row.saved) })}` : ""}
                    {row.oncePerCustomer ? ` · ${c.oncePerCustomer}` : ""}
                  </p>
                </div>
                {canEdit ? (
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={row.active}
                      label={c.activeSwitch}
                      disabled={pending}
                      onChange={(next) => run(() => setFieldCouponActive(row.id, next), next ? c.switchedOn : c.switchedOff)}
                    />
                    <button type="button" className={buttonClass("secondary", "sm")} onClick={() => open(row)}>
                      <Pencil aria-hidden /> {t.common.edit}
                    </button>
                    <button
                      type="button"
                      className={buttonClass("danger", "sm")}
                      disabled={pending}
                      aria-label={`${t.common.delete} ${row.code}`}
                      onClick={() => {
                        if (window.confirm(fmt(c.confirmDelete, { code: row.code }))) run(() => deleteFieldCoupon(row.id), c.deletedMsg);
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
        <Modal
          wide
          title={editing.id ? c.editTitle : c.newTitle}
          onClose={() => setEditing(null)}
          busy={pending}
          closeLabel={t.common.close}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const id = editing.id;
              run(() => saveFieldCoupon(id, draft), c.savedMsg, () => setEditing(null));
            }}
          >
            {formError ? <Notice tone="red">{formError}</Notice> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cp-code" className={labelClass}>{c.code}</label>
                <input
                  id="cp-code"
                  required
                  value={draft.code}
                  maxLength={24}
                  onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })}
                  className={cn(inputClass, "font-mono uppercase tracking-wide")}
                />
                <p className="mt-1 text-xs text-[#5E6B62]">{c.codeHelp}</p>
              </div>
              <div>
                <label htmlFor="cp-label" className={labelClass}>{c.label}</label>
                <input id="cp-label" required value={draft.label} maxLength={60} onChange={(e) => set({ label: e.target.value })} className={inputClass} />
                <p className="mt-1 text-xs text-[#5E6B62]">{c.labelHelp}</p>
              </div>
            </div>

            <fieldset className="space-y-3 rounded-2xl border border-[#1E3317]/10 p-4">
              <legend className="px-1 text-xs font-semibold text-[#3E5E2F]">{c.kind}</legend>
              <div className="flex flex-wrap gap-2">
                {(["percent", "flat"] as const).map((kind) => (
                  <label
                    key={kind}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold",
                      draft.kind === kind ? "border-[#1E3317] bg-[#EEF6CF] text-[#1E3317]" : "border-[#1E3317]/15 text-[#5E6B62]"
                    )}
                  >
                    <input type="radio" name="cp-kind" className="accent-[#1E3317]" checked={draft.kind === kind} onChange={() => set({ kind })} />
                    {kind === "percent" ? c.percent : c.flat}
                  </label>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="cp-value" className={labelClass}>{c.value} ({draft.kind === "percent" ? "%" : "₹"})</label>
                  <input id="cp-value" required inputMode="decimal" value={draft.value} onChange={(e) => set({ value: e.target.value.replace(/[^\d.]/g, "") })} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="cp-min" className={labelClass}>{c.minCart}</label>
                  <input id="cp-min" inputMode="decimal" value={draft.minCart} onChange={(e) => set({ minCart: e.target.value.replace(/[^\d.]/g, "") })} className={inputClass} />
                  <p className="mt-1 text-xs text-[#5E6B62]">{c.minCartHelp}</p>
                </div>
                <div>
                  <label htmlFor="cp-max" className={labelClass}>{c.maxDiscount}</label>
                  <input id="cp-max" inputMode="decimal" value={draft.maxDiscount} onChange={(e) => set({ maxDiscount: e.target.value.replace(/[^\d.]/g, "") })} className={inputClass} />
                  <p className="mt-1 text-xs text-[#5E6B62]">{c.maxDiscountHelp}</p>
                </div>
              </div>
            </fieldset>

            <fieldset className="rounded-2xl border border-[#1E3317]/10 p-4">
              <legend className="px-1 text-xs font-semibold text-[#3E5E2F]">{c.categories}</legend>
              <p className="mb-3 text-xs text-[#5E6B62]">{c.categoriesHelp}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {categories.map((cat) => {
                  const on = draft.categorySlugs.includes(cat.slug);
                  return (
                    <label key={cat.slug} className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-[#1E3317] hover:bg-[#F4F8EF]">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-[#1E3317]"
                        checked={on}
                        onChange={() =>
                          set({ categorySlugs: on ? draft.categorySlugs.filter((s) => s !== cat.slug) : [...draft.categorySlugs, cat.slug] })
                        }
                      />
                      {cat.title}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="cp-start" className={labelClass}>{c.startsAt}</label>
                <input id="cp-start" type="date" value={draft.startsAt} onChange={(e) => set({ startsAt: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label htmlFor="cp-end" className={labelClass}>{c.endsAt}</label>
                <input id="cp-end" type="date" value={draft.endsAt} onChange={(e) => set({ endsAt: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label htmlFor="cp-uses" className={labelClass}>{c.maxUses}</label>
                <input id="cp-uses" inputMode="numeric" value={draft.maxUses} onChange={(e) => set({ maxUses: e.target.value.replace(/\D/g, "") })} className={inputClass} />
              </div>
            </div>
            <p className="-mt-2 text-xs text-[#5E6B62]">{c.datesHelp} {c.maxUsesHelp}</p>

            <div className="flex flex-wrap items-center gap-6">
              <Switch checked={draft.oncePerCustomer} onChange={(v) => set({ oncePerCustomer: v })} label={c.oncePerCustomer} showLabel />
              <Switch checked={draft.active} onChange={(v) => set({ active: v })} label={c.activeSwitch} showLabel />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className={buttonClass("secondary")} onClick={() => setEditing(null)} disabled={pending}>
                {t.common.cancel}
              </button>
              <button type="submit" className={buttonClass("primary")} disabled={pending}>
                {pending ? t.common.saving : c.save}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
