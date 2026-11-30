"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assignFarmersByPhones,
  assignFarmersToOfficer,
  farmersForAssignment,
  unassignFarmers,
  type AssignableFarmer,
} from "@/lib/actions/field";
import { Modal } from "@/components/field/modal";
import { Badge, Notice, SearchBox, buttonClass, inputClass, labelClass } from "@/components/field/kit";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import { cn } from "@/lib/utils";

function mobileOf(phone: string) {
  const digits = phone.replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? digits : phone;
}

/**
 * Officers page: link farmers to one officer. Shows the officer's farmers, lets the admin search
 * the whole directory and assign (or move) farmers, remove one, or paste a list of mobile numbers.
 */
export function AssignFarmers({ officer, onClose }: { officer: { id: number; name: string }; onClose: () => void }) {
  const router = useRouter();
  const t = useFieldText();
  const o = t.officers;
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<AssignableFarmer[] | null>(null);
  const [mine, setMine] = useState<AssignableFarmer[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [paste, setPaste] = useState("");
  const [message, setMessage] = useState<{ tone: "green" | "red" | "amber"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [loading, setLoading] = useState(true);
  const changed = useRef(false);
  const searching = query.trim().length > 0;

  // The officer's own list, reloaded after every change.
  const loadMine = async () => {
    const list = await farmersForAssignment(officer.id, "");
    setMine(list);
    return list;
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const q = query.trim();
    const timer = setTimeout(async () => {
      try {
        const list = q ? await farmersForAssignment(officer.id, q) : await loadMine();
        if (alive) setRows(list);
      } catch {
        if (alive) setRows([]);
      } finally {
        if (alive) setLoading(false);
      }
    }, q ? 300 : 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, officer.id]);

  const refreshAfterChange = async () => {
    changed.current = true;
    const list = await loadMine();
    if (searching) {
      setRows(await farmersForAssignment(officer.id, query.trim()));
    } else {
      setRows(list);
    }
    setPicked(new Set());
  };

  const close = () => {
    if (changed.current) router.refresh();
    onClose();
  };

  const assign = (ids: number[]) => {
    setMessage(null);
    start(async () => {
      const res = await assignFarmersToOfficer(officer.id, ids);
      if (!res.ok) {
        setMessage({ tone: "red", text: res.error });
        return;
      }
      setMessage({ tone: "green", text: fmt(o.assignDone, { n: res.count, name: officer.name }) });
      await refreshAfterChange();
    });
  };

  const remove = (farmer: AssignableFarmer) => {
    if (!window.confirm(fmt(o.unassignConfirm, { name: farmer.name }))) return;
    setMessage(null);
    start(async () => {
      const res = await unassignFarmers([farmer.id]);
      if (!res.ok) {
        setMessage({ tone: "red", text: res.error });
        return;
      }
      setMessage({ tone: "green", text: fmt(o.removedDone, { name: officer.name }) });
      await refreshAfterChange();
    });
  };

  const assignPasted = () => {
    setMessage(null);
    start(async () => {
      const res = await assignFarmersByPhones(officer.id, paste);
      const missing = "missing" in res && res.missing?.length ? res.missing : [];
      const missingText = missing.length
        ? " " + fmt(o.assignMissing, { n: missing.length, list: missing.slice(0, 10).join(", ") + (missing.length > 10 ? "…" : "") })
        : "";
      if (!res.ok) {
        setMessage({ tone: "red", text: res.error + missingText });
        return;
      }
      setMessage({ tone: missing.length ? "amber" : "green", text: fmt(o.assignDone, { n: res.count, name: officer.name }) + missingText });
      setPaste("");
      await refreshAfterChange();
    });
  };

  const toggle = (id: number) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const list = rows ?? [];

  return (
    <Modal wide title={fmt(o.assignTitle, { name: officer.name })} description={o.assignDesc} onClose={close} busy={pending} closeLabel={t.common.close}>
      <div className="space-y-5">
        {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <SearchBox value={query} onChange={setQuery} placeholder={o.assignSearchPh} label={o.assignSearchPh} className="sm:max-w-none" />
          </div>
          {searching && picked.size > 0 ? (
            <button type="button" className={buttonClass("primary")} disabled={pending} onClick={() => assign([...picked])}>
              {fmt(o.assignSelected, { n: picked.size })}
            </button>
          ) : null}
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5E6B62]">
            {searching ? o.assignResults : fmt(o.assignCurrent, { n: mine.length.toLocaleString("en-IN") })}
          </p>
          <div className="max-h-[42vh] overflow-y-auto rounded-2xl border border-[#1E3317]/10">
            {loading && rows === null ? (
              <p className="p-4 text-sm text-[#5E6B62]">{o.assignLoading}</p>
            ) : list.length === 0 ? (
              <p className="p-4 text-sm text-[#5E6B62]">{searching ? o.assignNoMatch : o.assignEmpty}</p>
            ) : (
              <ul className="divide-y divide-[#1E3317]/8">
                {list.map((farmer) => {
                  const here = farmer.officerId === officer.id;
                  return (
                    <li key={farmer.id} className={cn("flex items-center gap-3 px-4 py-3", picked.has(farmer.id) && "bg-[#F4F8EF]")}>
                      {searching && !here ? (
                        <input
                          type="checkbox"
                          aria-label={farmer.name}
                          className="h-5 w-5 shrink-0 accent-[#2E4A22]"
                          checked={picked.has(farmer.id)}
                          onChange={() => toggle(farmer.id)}
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-[#1E3317]">{farmer.name}</p>
                        <p className="truncate text-xs tabular-nums text-[#5E6B62]">
                          {[mobileOf(farmer.phone), farmer.village].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </div>
                      {searching ? (
                        here ? (
                          <Badge tone="green">{o.assignHere}</Badge>
                        ) : (
                          <>
                            <span className="hidden text-xs text-[#5E6B62] sm:inline">
                              {farmer.officerName ? fmt(o.assignOther, { name: farmer.officerName }) : o.assignNone}
                            </span>
                            <button type="button" className={buttonClass("secondary", "sm")} disabled={pending} onClick={() => assign([farmer.id])}>
                              {farmer.officerId ? o.assignMove : o.assignOne}
                            </button>
                          </>
                        )
                      ) : (
                        <button type="button" className={buttonClass("danger", "sm")} disabled={pending} onClick={() => remove(farmer)}>
                          {o.unassignBtn}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAFBF7] p-4">
          <label htmlFor="assign-paste" className={labelClass}>
            {o.assignPasteTitle}
          </label>
          <p className="mb-2 text-xs leading-5 text-[#5E6B62]">{o.assignPasteHint}</p>
          <textarea
            id="assign-paste"
            rows={3}
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            className={cn(inputClass, "h-auto min-h-20 py-2")}
            placeholder="9876543210&#10;9123456780"
          />
          <div className="mt-3 flex justify-end">
            <button type="button" className={buttonClass("primary")} disabled={pending || !paste.trim()} onClick={assignPasted}>
              {o.assignPasteBtn}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
