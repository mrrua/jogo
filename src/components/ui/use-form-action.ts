"use client";

import { useState, useTransition } from "react";
import { attempt } from "@/lib/attempt";

type ActionResult = { error?: string; field?: string; success?: string };

/**
 * Submit a form to a server action without ever losing what was typed. Errors,
 * including a lost connection, come back as `error` (and the `field` it is
 * about, if the action says so).
 */
export function useFormAction(
  action: (fd: FormData) => Promise<ActionResult | void>,
  onSuccess?: (form: HTMLFormElement) => void,
) {
  const [problem, setProblem] = useState<{ error: string; field?: string } | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setProblem(null);
    setSuccess(null);
    startTransition(async () => {
      const result: ActionResult | void = await attempt<ActionResult | void>(() => action(fd));
      if (result?.error) {
        setProblem({ error: result.error, field: result.field });
        if (result.field) {
          const input = form.elements.namedItem(result.field);
          if (input instanceof HTMLElement) input.focus();
        }
        return;
      }
      setSuccess(result?.success ?? null);
      onSuccess?.(form);
    });
  }

  return {
    onSubmit,
    pending,
    success,
    /** The message for one field, or for the whole form when no field is named. */
    errorFor: (field?: string) =>
      problem && problem.field === field ? problem.error : null,
  };
}
