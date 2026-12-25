"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { submitAdminAction, type ActionResult } from "@/modules/admin/actions/admin";

interface Props {
  fn: string;
  /** Hidden fields, e.g. { p_facility_id: id, p_status: "approved" }. */
  fields: Record<string, string>;
  children?: ReactNode;
  submit: string;
  tone?: "primary" | "danger" | "neutral";
  /** Asks the browser to confirm before submitting. */
  confirm?: string;
  inline?: boolean;
  resetOnSuccess?: boolean;
}

export function ActionForm({ fn, fields, children, submit, tone = "neutral", confirm, inline, resetOnSuccess }: Props) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(submitAdminAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      action={action}
      className={`ca-form${inline ? " ca-form-inline" : ""}`}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="_fn" value={fn} />
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <button type="submit" className={`ca-btn ca-btn-${tone}`} disabled={pending}>{pending ? "Saving…" : submit}</button>
      {state && <p role="status" className={state.ok ? "ca-form-ok" : "ca-form-err"}>{state.message}</p>}
    </form>
  );
}
