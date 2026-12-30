"use client";

import { useRef } from "react";
import { Cross } from "@/components/ui/icons";

/** The whole photo, kept to a sensible height. Tapping it fills the screen. */
export function HighlightPhoto({ src }: { src: string }) {
  const full = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        aria-label="View the full photo"
        onClick={() => full.current?.showModal()}
        className="mx-auto block max-w-full cursor-zoom-in overflow-hidden rounded-2xl border border-[var(--color-border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-cyan)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Game night highlight" className="max-h-[28rem] max-w-full" />
      </button>
      {/* Esc closes it, and so does a tap anywhere. */}
      <dialog
        ref={full}
        aria-label="Highlight photo"
        onClick={() => full.current?.close()}
        className="m-auto max-h-none max-w-none bg-transparent p-0 backdrop:bg-black/85"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Game night highlight"
          loading="lazy"
          className="max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] rounded-xl"
        />
        <button
          type="button"
          autoFocus
          aria-label="Close photo"
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-lg text-white focus-visible:outline-2 focus-visible:outline-white"
        >
          <Cross className="h-4 w-4" />
        </button>
      </dialog>
    </>
  );
}
