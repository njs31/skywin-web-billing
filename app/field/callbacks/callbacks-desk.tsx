"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageSquareText, Phone, PhoneCall } from "lucide-react";
import { logFieldCallback } from "@/lib/actions/field-callbacks";
import { Badge, EmptyState, Notice, PageHeader, Panel, buttonClass, inputClass, labelClass, type Tone } from "@/components/field/kit";
import { Modal } from "@/components/field/modal";
import { useFieldText } from "@/components/field/lang";
import { fmt } from "@/lib/field-i18n";
import { CALLBACK_STATUSES, type CallbackStatus } from "@/lib/field-callback-rules";
import { cn } from "@/lib/utils";

type Note = { id: number; authorName: string | null; note: string | null; statusAfter: string | null; createdAt: string };
export type CallbackRow = {
  id: number;
  phone: string;
  name: string | null;
  role: string;
  message: string | null;
  status: string;
  village: string | null;
  createdAt: string;
  updatedAt: string;
  notes: Note[];
};

const TONES: Record<string, Tone> = { new: "red", contacted: "blue", later: "amber", not_reachable: "grey", resolved: "green" };

function when(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

export function CallbacksDesk({
  filter,
  requests,
  counts,
}: {
  filter: string;
  requests: CallbackRow[];
  counts: Record<string, number>;
}) {
  const t = useFieldText();
  const c = t.callbacks;
  const router = useRouter();
  const [logging, setLogging] = useState<CallbackRow | null>(null);
  const [status, setStatus] = useState<CallbackStatus>("contacted");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, start] = useTransition();

  const statusText: Record<string, string> = {
    new: c.statusNew,
    contacted: c.statusContacted,
    later: c.statusLater,
    not_reachable: c.statusNotReachable,
    resolved: c.statusResolved,
  };
  const roleText = (role: string) => (role === "farmer" ? c.farmer : role === "manager" ? c.manager : c.officer);
  const tabs: Array<{ key: string; label: string; n: number | undefined }> = [
    { key: "open", label: c.open, n: counts.open },
    { key: "new", label: c.statusNew, n: counts.new },
    { key: "later", label: c.statusLater, n: counts.later },
    { key: "resolved", label: c.statusResolved, n: counts.resolved },
    { key: "all", label: c.all, n: counts.all },
  ];

  function openLog(row: CallbackRow) {
    setError("");
    setNote("");
    setStatus(row.status === "new" ? "contacted" : (row.status as CallbackStatus));
    setLogging(row);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={c.title}
        description={c.subtitle}
        actions={counts.new ? <Badge tone="red">{fmt(c.newCount, { n: counts.new })}</Badge> : null}
      />
      {notice ? <Notice tone="green">{notice}</Notice> : null}

      <nav aria-label={c.title} className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={`/field/callbacks?status=${tab.key}`}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold",
              filter === tab.key ? "bg-[#1E3317] text-white" : "bg-white text-[#3E5E2F] ring-1 ring-[#1E3317]/12 hover:bg-[#F4F8EF]"
            )}
            aria-current={filter === tab.key ? "page" : undefined}
          >
            {tab.label}
            <span className={cn("text-xs", filter === tab.key ? "text-[#C6E26A]" : "text-[#5E6B62]")}>{tab.n ?? 0}</span>
          </Link>
        ))}
      </nav>

      <Panel title={<span className="inline-flex items-center gap-2"><PhoneCall className="h-4 w-4" aria-hidden /> {c.title}</span>} bodyClassName="p-0">
        {requests.length === 0 ? (
          <EmptyState icon={<PhoneCall />} title={c.empty} body={c.emptyHelp} />
        ) : (
          <ul>
            {requests.map((row) => (
              <li key={row.id} className="border-t border-[#1E3317]/8 px-4 py-4 first:border-t-0">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#1E3317]">{row.name || row.phone}</span>
                      <Badge tone="grey">{roleText(row.role)}</Badge>
                      <Badge tone={TONES[row.status] ?? "grey"}>{statusText[row.status] ?? row.status}</Badge>
                    </div>
                    <p className="text-sm text-[#3E5E2F]">
                      <a href={`tel:+91${row.phone}`} className="font-semibold text-[#245B3E] hover:underline">
                        +91 {row.phone}
                      </a>
                      {row.village ? ` · ${row.village}` : ""} · {fmt(c.requested, { when: when(row.createdAt) })}
                    </p>
                    <p className={cn("whitespace-pre-line text-sm", row.message ? "text-[#1E3317]" : "italic text-[#5E6B62]")}>
                      {row.message ? (
                        <>
                          <MessageSquareText className="mr-1 inline h-3.5 w-3.5 text-[#5E6B62]" aria-hidden />
                          {row.message}
                        </>
                      ) : (
                        c.noMessage
                      )}
                    </p>
                    {row.notes.length ? (
                      <details className="pt-1">
                        <summary className="cursor-pointer text-xs font-semibold text-[#245B3E]">
                          {c.history} ({row.notes.length})
                        </summary>
                        <ul className="mt-2 space-y-2 border-l-2 border-[#C6E26A] pl-3">
                          {row.notes.map((n) => (
                            <li key={n.id} className="text-sm">
                              <p className="text-xs text-[#5E6B62]">
                                {fmt(c.by, { name: n.authorName ?? "", when: when(n.createdAt) })}
                                {n.statusAfter ? ` · ${statusText[n.statusAfter] ?? n.statusAfter}` : ""}
                              </p>
                              {n.note ? <p className="whitespace-pre-line text-[#1E3317]">{n.note}</p> : null}
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <a href={`tel:+91${row.phone}`} className={buttonClass("secondary", "sm")}>
                      <Phone aria-hidden /> {c.call}
                    </a>
                    <button type="button" className={buttonClass("primary", "sm")} onClick={() => openLog(row)}>
                      {c.log}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {logging ? (
        <Modal
          title={fmt(c.logTitle, { name: logging.name || logging.phone })}
          description={logging.message ?? undefined}
          onClose={() => setLogging(null)}
          busy={pending}
          closeLabel={t.common.close}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setError("");
              const id = logging.id;
              start(async () => {
                try {
                  await logFieldCallback(id, { status, note });
                  setLogging(null);
                  setNotice(c.savedLog);
                  router.refresh();
                } catch (err) {
                  setError(err instanceof Error ? err.message : t.common.somethingWrong);
                }
              });
            }}
          >
            {error ? <Notice tone="red">{error}</Notice> : null}
            <fieldset>
              <legend className={labelClass}>{c.newStatus}</legend>
              <div className="flex flex-wrap gap-2">
                {CALLBACK_STATUSES.filter((s) => s !== "new").map((s) => (
                  <label
                    key={s}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold",
                      status === s ? "border-[#1E3317] bg-[#EEF6CF] text-[#1E3317]" : "border-[#1E3317]/15 text-[#5E6B62]"
                    )}
                  >
                    <input type="radio" name="cb-status" className="accent-[#1E3317]" checked={status === s} onChange={() => setStatus(s)} />
                    {statusText[s]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="cb-note" className={labelClass}>{c.note}</label>
              <textarea
                id="cb-note"
                rows={4}
                value={note}
                maxLength={1000}
                placeholder={c.notePlaceholder}
                onChange={(e) => setNote(e.target.value)}
                className={cn(inputClass, "h-auto min-h-24 py-2")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className={buttonClass("secondary")} onClick={() => setLogging(null)} disabled={pending}>
                {t.common.cancel}
              </button>
              <button type="submit" className={buttonClass("primary")} disabled={pending}>
                {pending ? t.common.saving : c.saveLog}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
