"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Trash2, X } from "lucide-react";
import { translateCropTextAction } from "@/lib/actions/field-crop-calendar";
import { buttonClass } from "@/components/field/kit";
import type { FieldText } from "@/lib/field-i18n";
import { cn } from "@/lib/utils";

export type CropText = FieldText["cropCal"];

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

/** A photo with Upload / Replace / Remove. Uploads go to the dashboard's media store. */
export function PhotoField({
  value,
  onChange,
  disabled,
  text,
  onError,
  className,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  disabled?: boolean;
  text: CropText;
  onError: (message: string) => void;
  className?: string;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return onError(text.imageType);
    if (file.size > 5 * 1024 * 1024) return onError(text.imageTooBig);
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/field/media", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error || text.imageFailed);
      onChange(json.url);
    } catch (err) {
      onError(err instanceof Error ? err.message : text.imageFailed);
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className={cn("flex flex-wrap items-end gap-3", className)}>
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="aspect-[4/3] w-40 rounded-xl border border-[#1E3317]/10 bg-[#EDF2E7] object-cover" />
      ) : (
        <div className="flex aspect-[4/3] w-40 items-center justify-center rounded-xl border border-dashed border-[#1E3317]/20 bg-[#F4F8EF] text-xs text-[#5E6B62]">
          {text.noPhoto}
        </div>
      )}
      {!disabled ? (
        <div className="flex flex-col gap-2">
          <input ref={input} id={inputId} type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} />
          <label htmlFor={inputId} className={cn(buttonClass("secondary", "sm"), "cursor-pointer", uploading && "pointer-events-none opacity-60")}>
            <ImagePlus aria-hidden /> {uploading ? text.uploading : value ? text.replacePhoto : text.uploadPhoto}
          </label>
          {value ? (
            <button type="button" className={buttonClass("ghost", "sm")} onClick={() => onChange(null)} disabled={uploading}>
              <X aria-hidden /> {text.removePhoto}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * While there are unsaved changes: warns before closing or reloading the tab, and asks before
 * following any link on the dashboard (menu, back link, stage links).
 */
export function useUnsavedWarning(dirty: boolean, message: string) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, message]);
}

/** Asks before following a link away from unsaved changes. */
export function confirmLeave(dirty: boolean, text: CropText) {
  return !dirty || window.confirm(text.leaveWarning);
}

export function moveItem<T>(list: T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(index, 1);
  next.splice(to, 0, item!);
  return next;
}

export const replaceAt = <T,>(list: T[], index: number, item: T) => list.map((x, i) => (i === index ? item : x));
export const removeAt = <T,>(list: T[], index: number) => list.filter((_, i) => i !== index);

/** ▲ ▼ buttons. */
export function MoveButtons({ index, count, onMove, disabled, text }: { index: number; count: number; onMove: (by: -1 | 1) => void; disabled?: boolean; text: CropText }) {
  return (
    <>
      <button type="button" aria-label={text.moveUp} title={text.moveUp} disabled={disabled || index === 0} className={buttonClass("secondary", "sm")} onClick={() => onMove(-1)}>
        <ArrowUp aria-hidden />
      </button>
      <button type="button" aria-label={text.moveDown} title={text.moveDown} disabled={disabled || index === count - 1} className={buttonClass("secondary", "sm")} onClick={() => onMove(1)}>
        <ArrowDown aria-hidden />
      </button>
    </>
  );
}

/** A remove button that asks once ("Yes, remove" / Cancel) before acting. */
export function RemoveButton({ label, question, onConfirm, disabled, text, cancel }: { label: string; question: string; onConfirm: () => void; disabled?: boolean; text: CropText; cancel: string }) {
  const [asking, setAsking] = useState(false);
  if (asking) {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#8E3B34]">{question}</span>
        <button
          type="button"
          disabled={disabled}
          className={buttonClass("danger", "sm")}
          onClick={() => {
            setAsking(false);
            onConfirm();
          }}
        >
          {text.yes}
        </button>
        <button type="button" className={buttonClass("ghost", "sm")} onClick={() => setAsking(false)}>
          {cancel}
        </button>
      </span>
    );
  }
  return (
    <button type="button" disabled={disabled} className={buttonClass("danger", "sm")} onClick={() => setAsking(true)}>
      <Trash2 aria-hidden /> {label}
    </button>
  );
}

/**
 * "Fill Tamil": for each pair whose Tamil is blank and English isn't, asks Google for a Tamil
 * version and hands it back. Multi-line boxes are translated line by line so points stay apart.
 * Returns how many boxes were filled.
 */
export async function fillBlankTamil(
  pairs: Array<{ en: string; ta: string; lines?: boolean; set: (ta: string) => void }>
): Promise<{ filled: number; error?: string }> {
  const todo = pairs.filter((p) => !p.ta.trim() && p.en.trim());
  if (!todo.length) return { filled: 0 };
  const texts: string[] = [];
  const spans = todo.map((p) => {
    const parts = p.lines ? p.en.split(/\r?\n/).map((l) => l.trim()).filter(Boolean) : [p.en.trim()];
    const start = texts.length;
    texts.push(...parts);
    return { start, count: parts.length };
  });
  const res = await translateCropTextAction(texts);
  if (!res.ok) return { filled: 0, error: res.error };
  todo.forEach((p, i) => {
    const { start, count } = spans[i]!;
    const out = res.ta.slice(start, start + count).map((t) => t.trim());
    if (out.some(Boolean)) p.set(out.join("\n"));
  });
  return { filled: todo.length };
}

export function formatWhen(iso: string) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return iso;
  }
}
