import Link from "next/link";
import { AlertTriangle, CloudOff, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { getT } from "../../i18n/server";
import type { AppError } from "../../data/result";

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="cz-state">
      <span className="cz-state__icon">
        <Inbox aria-hidden />
      </span>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action && (
        <Link className="cz-btn cz-btn--outline" href={action.href}>
          {action.label}
        </Link>
      )}
    </div>
  );
}

export async function NotConnectedState() {
  const { t } = await getT();
  return (
    <div className="cz-state" role="status">
      <span className="cz-state__icon">
        <CloudOff aria-hidden />
      </span>
      <h3>{t("state.notConnected.title")}</h3>
      <p>{t("state.notConnected.body")}</p>
    </div>
  );
}

export async function ConfigErrorState() {
  const { t } = await getT();
  return (
    <div className="cz-state cz-state--error" role="alert">
      <span className="cz-state__icon">
        <AlertTriangle aria-hidden />
      </span>
      <h3>{t("state.configError.title")}</h3>
      <p>{t("state.configError.body")}</p>
    </div>
  );
}

export async function ErrorState({ children }: { children?: ReactNode }) {
  const { t } = await getT();
  return (
    <div className="cz-state cz-state--error" role="alert">
      <span className="cz-state__icon">
        <AlertTriangle aria-hidden />
      </span>
      <h3>{t("state.error.title")}</h3>
      <p>{t("state.error.body")}</p>
      {children}
    </div>
  );
}

/** Renders the right fallback for a failed repository call. */
export async function ResultError({ error }: { error: AppError }) {
  if (error.code === "NOT_CONNECTED") return <NotConnectedState />;
  if (error.code === "CONFIGURATION") return <ConfigErrorState />;
  return <ErrorState />;
}
