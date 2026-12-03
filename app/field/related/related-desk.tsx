"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, ShoppingBasket, Trash2 } from "lucide-react";
import {
  addRelatedProduct,
  moveRelatedProduct,
  removeRelatedProduct,
  searchRelatedProducts,
  type RelatedRow,
} from "@/lib/actions/field-related";
import { Badge, EmptyState, Notice, PageHeader, Panel, buttonClass, inputClass } from "@/components/field/kit";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import { formatInr } from "@/lib/field-product-rules";

type Found = Awaited<ReturnType<typeof searchRelatedProducts>>[number];

export function RelatedDesk({ canEdit, rows, max }: { canEdit: boolean; rows: RelatedRow[]; max: number }) {
  const t = useFieldText();
  const r = t.related;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  const searching = canEdit && query.trim().length >= 2;
  const found = searching ? results : [];
  const inList = new Set(rows.map((row) => row.productId));

  useEffect(() => {
    if (!searching) return;
    let alive = true;
    const id = setTimeout(() => {
      searchRelatedProducts(query)
        .then((list) => alive && setResults(list))
        .catch(() => alive && setResults([]));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [query, searching]);

  function run(fn: () => Promise<unknown>) {
    setError("");
    start(async () => {
      try {
        await fn();
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.common.somethingWrong);
      }
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader eyebrow={t.nav.related} title={r.title} description={r.help} />
      {!canEdit ? <Notice tone="amber">{r.readOnly}</Notice> : null}
      {error ? <Notice tone="red">{error}</Notice> : null}

      {canEdit ? (
        <Panel title={r.addTitle} description={fmt(r.limit, { max })} bodyClassName="space-y-3 p-4 sm:p-5">
          <input
            className={inputClass}
            value={query}
            placeholder={r.searchPlaceholder}
            aria-label={r.searchPlaceholder}
            onChange={(e) => setQuery(e.target.value)}
          />
          {found.length ? (
            <ul className="divide-y divide-[#1E3317]/8 rounded-xl border border-[#1E3317]/10">
              {found.map((item) => (
                <li key={item.productId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    {item.name} <span className="text-xs text-[#5E6B62]">#{item.productId}</span>
                  </span>
                  <button
                    type="button"
                    className={buttonClass("secondary", "sm")}
                    disabled={pending || inList.has(item.productId) || rows.length >= max}
                    onClick={() => run(() => addRelatedProduct(item.productId))}
                  >
                    <Plus className="h-4 w-4" />
                    {inList.has(item.productId) ? r.added : r.add}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </Panel>
      ) : null}

      <Panel title={fmt(r.listTitle, { count: rows.length })}>
        {rows.length === 0 ? (
          <EmptyState icon={<ShoppingBasket />} title={r.emptyTitle} body={r.emptyBody} />
        ) : (
          <ol className="divide-y divide-[#1E3317]/8">
            {rows.map((row, index) => (
              <li key={row.productId} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                <span className="w-6 text-right text-xs font-semibold text-[#5E6B62]">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#1E3317]">{row.name}</p>
                  <p className="text-xs text-[#5E6B62]">
                    {row.sku ? `${row.sku} · ` : ""}
                    {formatInr(row.appPrice)} · {fmt(r.stock, { count: Math.round(row.stock) })}
                  </p>
                </div>
                {!row.shown ? <Badge tone="amber">{r.notShown}</Badge> : row.stock <= 0 ? <Badge tone="grey">{r.outOfStock}</Badge> : null}
                {canEdit ? (
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label={r.moveUp} className={buttonClass("ghost", "sm")} disabled={pending || index === 0} onClick={() => run(() => moveRelatedProduct(row.productId, "up"))}>
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" aria-label={r.moveDown} className={buttonClass("ghost", "sm")} disabled={pending || index === rows.length - 1} onClick={() => run(() => moveRelatedProduct(row.productId, "down"))}>
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button type="button" aria-label={t.common.remove} className={buttonClass("danger", "sm")} disabled={pending} onClick={() => run(() => removeRelatedProduct(row.productId))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}
