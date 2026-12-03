"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing, IndianRupee } from "lucide-react";
import { setFieldProductPrice } from "@/lib/actions/field";
import { Notice, buttonClass, inputClass, labelClass } from "@/components/field/kit";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import { formatGst, formatInr } from "@/lib/field-product-rules";

/** The Field app's own selling price (ex-GST). Saving it never changes billing's price. */
export function AppPriceCard({
  productId,
  listed,
  appPrice,
  billingRate,
  gstRate,
  waiting,
}: {
  productId: number;
  listed: boolean;
  appPrice: number | null;
  billingRate: number;
  gstRate: string;
  waiting: number;
}) {
  const t = useFieldText();
  const d = t.detail;
  const router = useRouter();
  const [value, setValue] = useState(appPrice != null ? String(appPrice) : "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const gst = Number(gstRate) || 0;
  const typed = Number(value);
  const withGst = Number.isFinite(typed) && typed > 0 ? Math.round(typed * (1 + gst / 100) * 100) / 100 : null;

  function save() {
    setError("");
    setSaved(false);
    start(async () => {
      const result = await setFieldProductPrice(productId, value);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setValue(String(result.price));
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border border-[#1E3317]/10 bg-white p-5 shadow-sm">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-[#1E3317]">
          <IndianRupee className="h-4 w-4" aria-hidden /> {d.appPrice}
        </h2>
        <p className="mt-1 text-xs leading-5 text-[#5E6B62]">{d.appPriceHelp}</p>
      </div>
      {!listed ? (
        <Notice tone="amber">{d.appPriceNotListed}</Notice>
      ) : (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <div className="w-44">
            <label htmlFor="app-price" className={labelClass}>
              {d.appPrice} (₹)
            </label>
            <input
              id="app-price"
              inputMode="decimal"
              className={inputClass}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setSaved(false);
              }}
            />
          </div>
          <button type="submit" className={buttonClass("primary")} disabled={pending || !value.trim()}>
            {pending ? t.common.saving : d.appPriceSave}
          </button>
          <div className="text-xs leading-5 text-[#5E6B62]">
            {withGst != null ? <p className="font-semibold text-[#1E3317]">{fmt(d.appPriceWithGst, { gst: formatGst(gstRate), price: formatInr(withGst) })}</p> : null}
            <p>{fmt(d.appPriceBilling, { price: formatInr(billingRate) })}</p>
          </div>
        </form>
      )}
      {error ? <Notice tone="red">{error}</Notice> : null}
      {saved ? <Notice>{d.appPriceSaved}</Notice> : null}
      {waiting > 0 ? (
        <p className="flex items-center gap-2 text-xs font-semibold text-[#245B3E]">
          <BellRing className="h-4 w-4" aria-hidden /> {fmt(d.stockAlertsWaiting, { count: waiting })}
        </p>
      ) : null}
    </section>
  );
}
