"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { IDLE, type ActionState } from "../../data/result";
import type { MessageKey } from "../../i18n";
import { useT } from "../../i18n/provider";

export type ServerAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

export function FormMessage({ state, successKey }: { state: ActionState; successKey?: MessageKey }) {
  const { t } = useT();
  if (state.status === "idle") return null;
  if (state.status === "success") {
    const key = (state.messageKey as MessageKey | undefined) ?? successKey;
    return key ? (
      <p className="cz-notice cz-notice--success" role="status">
        <CheckCircle2 size={18} aria-hidden /> {t(key)}
      </p>
    ) : null;
  }
  return (
    <div className="cz-notice cz-notice--danger" role="alert">
      <AlertTriangle size={18} aria-hidden />
      <div>
        <p>{t(`error.${state.code}` as MessageKey)}</p>
        {state.fieldErrors &&
          Object.values(state.fieldErrors).map((k) => <p key={k}>{t(k as MessageKey)}</p>)}
      </div>
    </div>
  );
}

export function SubmitButton({
  children,
  pendingLabel,
  className = "cz-btn",
  disabled,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const { pending } = useFormStatus();
  const { t } = useT();
  return (
    <button type="submit" className={className} disabled={pending || disabled} aria-busy={pending} aria-label={ariaLabel}>
      {pending ? (pendingLabel ?? t("action.saving")) : children}
    </button>
  );
}

/** Progressive-enhancement form wired to a server action, with consistent error/success output. */
export function ActionForm({
  action,
  children,
  className,
  successKey,
  resetOnSuccess,
  onDone,
}: {
  action: ServerAction;
  children: ReactNode;
  className?: string;
  successKey?: MessageKey;
  resetOnSuccess?: boolean;
  onDone?: (state: ActionState) => void;
}) {
  const [state, formAction] = useActionState(action, IDLE);
  const ref = useRef<HTMLFormElement>(null);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });

  // Runs once per distinct result, even when the parent passes a new inline callback each render.
  useEffect(() => {
    if (state.status === "success") {
      if (resetOnSuccess) ref.current?.reset();
      onDoneRef.current?.(state);
    }
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className ?? "cz-stack"}>
      {children}
      <FormMessage state={state} successKey={successKey} />
    </form>
  );
}
