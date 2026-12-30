"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { setLeaveGuard } from "@/lib/leave-guard";

/**
 * While `dirty`, ask before a link, the Back button, a reload or a closed tab
 * throws the changes away. Returns a function to call once they are saved.
 */
export function useUnsavedChanges(dirty: boolean, ask: () => Promise<boolean>) {
  const router = useRouter();
  const latestAsk = useRef(ask);
  const released = useRef(false);
  const asking = useRef(false);
  /** True while the spare history entry below is there to go back from. */
  const spare = useRef(false);

  useEffect(() => {
    latestAsk.current = ask;
  });

  useEffect(() => {
    if (!dirty) return;
    released.current = false;

    async function confirmLeave() {
      if (released.current) return true;
      if (asking.current) return false;
      asking.current = true;
      const ok = await latestAsk.current();
      asking.current = false;
      if (ok) released.current = true;
      return ok;
    }
    setLeaveGuard(confirmLeave);

    // Runs before Next's links see the tap.
    function onClick(e: MouseEvent) {
      if (released.current || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin) return; // beforeunload asks
      if (url.pathname === window.location.pathname && url.hash) return;
      e.preventDefault();
      e.stopPropagation();
      void confirmLeave().then((ok) => {
        if (ok) router.push(url.pathname + url.search + url.hash);
      });
    }

    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!released.current) e.preventDefault();
    }

    // A spare entry for this same page, so the first Back stays here to ask.
    const here = window.location.href;
    const addSpare = () => {
      window.history.pushState(null, "", here);
      spare.current = true;
    };
    if (!spare.current) addSpare();
    function onPopState() {
      if (window.location.href !== here) return; // a jump within the page
      spare.current = false;
      if (released.current) return;
      void confirmLeave().then((ok) => {
        if (ok) router.back();
        else addSpare();
      });
    }

    window.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("popstate", onPopState);
    return () => {
      setLeaveGuard(null);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("popstate", onPopState);
    };
  }, [dirty, router]);

  // Saved without leaving: Back shouldn't take two presses for the spare entry.
  useEffect(() => {
    if (dirty) return;
    const here = window.location.href;
    function onPopState() {
      if (!spare.current || window.location.href !== here) return;
      spare.current = false;
      router.back();
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [dirty, router]);

  return () => {
    released.current = true;
  };
}
