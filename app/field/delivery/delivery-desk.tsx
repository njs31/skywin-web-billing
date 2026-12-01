"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Truck } from "lucide-react";
import { saveFieldAllowedPins, saveFieldDeliveryOptions } from "@/lib/actions/field";
import { Badge, Notice, PageHeader, Panel, Switch, buttonClass, inputClass, labelClass } from "@/components/field/kit";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import { pinsFromText, type AllowedPins, type DeliverySettings } from "@/lib/field-delivery-rules";
import { cn } from "@/lib/utils";

export function DeliveryDesk({
  canEdit,
  delivery,
  pins,
}: {
  canEdit: boolean;
  delivery: DeliverySettings;
  pins: AllowedPins;
}) {
  const t = useFieldText();
  const d = t.delivery;
  const router = useRouter();
  const [standardEnabled, setStandardEnabled] = useState(delivery.standardEnabled);
  const [standardLabel, setStandardLabel] = useState(delivery.standardLabel);
  const [standardFee, setStandardFee] = useState(String(delivery.standardFee));
  const [expressLabel, setExpressLabel] = useState(delivery.expressLabel);
  const [pinsOn, setPinsOn] = useState(pins.enabled);
  const [pinsText, setPinsText] = useState(pins.pins.join(", "));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, start] = useTransition();
  const typedPins = pinsFromText(pinsText);
  const feeNumber = Number(standardFee.trim() || "0");

  function run(fn: () => Promise<unknown>, done: string) {
    setError("");
    setNotice("");
    start(async () => {
      try {
        await fn();
        setNotice(done);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : t.common.somethingWrong);
      }
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader title={d.title} description={d.subtitle} />
      {!canEdit ? <Notice tone="amber">{d.readOnly}</Notice> : null}
      {error ? <Notice tone="red">{error}</Notice> : null}
      {notice && !error ? <Notice tone="green">{notice}</Notice> : null}

      <Panel title={<span className="inline-flex items-center gap-2"><Truck className="h-4 w-4" aria-hidden /> {d.optionsTitle}</span>} description={d.optionsSub} bodyClassName="p-4 sm:p-5">
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canEdit) return;
            run(() => saveFieldDeliveryOptions({ standardEnabled, standardLabel, standardFee, expressLabel }), d.savedOptions);
          }}
        >
          <fieldset className="space-y-3 rounded-2xl border border-[#1E3317]/10 p-4" disabled={!canEdit || pending}>
            <legend className="sr-only">{d.standard}</legend>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-[#1E3317]">
                {d.standard} <Badge tone="green">{d.firstDefault}</Badge>
              </p>
              <Switch checked={standardEnabled} onChange={setStandardEnabled} label={d.standardSwitch} showLabel disabled={!canEdit || pending} />
            </div>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
              <div>
                <label htmlFor="std-label" className={labelClass}>{d.nameInApp}</label>
                <input id="std-label" value={standardLabel} maxLength={60} onChange={(e) => setStandardLabel(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="std-fee" className={labelClass}>{d.flatFee}</label>
                <input
                  id="std-fee"
                  inputMode="decimal"
                  value={standardFee}
                  onChange={(e) => setStandardFee(e.target.value.replace(/[^\d.]/g, ""))}
                  className={inputClass}
                />
                <p className="mt-1 text-xs text-[#5E6B62]">
                  {Number.isFinite(feeNumber) && feeNumber === 0 ? d.showsFree : fmt(d.showsFee, { fee: standardFee || "0" })}
                </p>
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-3 rounded-2xl border border-[#1E3317]/10 p-4" disabled={!canEdit || pending}>
            <legend className="sr-only">{d.express}</legend>
            <p className="text-sm font-bold text-[#1E3317]">{d.express}</p>
            <div>
              <label htmlFor="exp-label" className={labelClass}>{d.nameInApp}</label>
              <input id="exp-label" value={expressLabel} maxLength={60} onChange={(e) => setExpressLabel(e.target.value)} className={inputClass} />
              <p className="mt-1 text-xs text-[#5E6B62]">{d.expressFee}</p>
            </div>
          </fieldset>
          <p className="text-xs text-[#5E6B62]">{d.bothRoles}</p>
          {canEdit ? (
            <button type="submit" disabled={pending} className={buttonClass("primary")}>
              {pending ? t.common.saving : d.saveOptions}
            </button>
          ) : null}
        </form>
      </Panel>

      <Panel title={<span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4" aria-hidden /> {d.pinsTitle}</span>} description={d.pinsSub} bodyClassName="p-4 sm:p-5">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!canEdit) return;
            run(() => saveFieldAllowedPins({ enabled: pinsOn, pinsText }), d.savedPins);
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={cn("text-sm font-semibold", pinsOn ? "text-[#245B3E]" : "text-[#5E6B62]")}>{pinsOn ? d.pinsOn : d.pinsOff}</span>
            <Switch checked={pinsOn} onChange={setPinsOn} label={d.pinsSwitch} showLabel disabled={!canEdit || pending} />
          </div>
          <div>
            <label htmlFor="pins" className={labelClass}>{d.pinsLabel}</label>
            <textarea
              id="pins"
              rows={6}
              value={pinsText}
              disabled={!canEdit || pending}
              onChange={(e) => setPinsText(e.target.value)}
              placeholder="612001, 612002, 612401"
              className={cn(inputClass, "h-auto min-h-32 py-2 font-mono")}
            />
            <p className="mt-1 text-xs text-[#5E6B62]">{fmt(d.pinsCount, { n: typedPins.length.toLocaleString("en-IN") })}</p>
          </div>
          {canEdit ? (
            <button type="submit" disabled={pending} className={buttonClass("primary")}>
              {pending ? t.common.saving : d.savePins}
            </button>
          ) : null}
        </form>
      </Panel>
    </div>
  );
}
