"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Headset, Send, X } from "lucide-react";
import { formatInstant } from "@/lib/i18n/format";
import { escalateTicketAction, sendSupportMessageAction } from "../../actions/reviews-support";
import type { SupportThread } from "../../domain/types";
import type { MessageKey } from "../../i18n";
import { useT } from "../../i18n/provider";
import { ActionForm, SubmitButton } from "../ui/ActionForm";

const TOPICS: MessageKey[] = [
  "support.topic.bookings",
  "support.topic.payments",
  "support.topic.refunds",
  "support.topic.cancellations",
  "support.topic.facilities",
  "support.topic.howto",
];

/**
 * AI-first support. The assistant backend is behind `SupportThread.assistantMode`:
 * `connected` (real AI), `demo` (scripted development responder) or `none` (handled by the page).
 * The conversation and its booking context live in the repository, so they survive reloads.
 */
export function SupportChat({ thread }: { thread: SupportThread }) {
  const { t, locale } = useT();
  const endRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [thread.messages.length]);

  const escalated = thread.status === "escalated" && thread.ticketReference;

  return (
    <div className="cz-stack">
      {thread.assistantMode === "demo" && <p className="cz-notice cz-notice--warning">{t("support.mode.demo")}</p>}
      {thread.bookingReference && (
        <p className="cz-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <span className="cz-chip">{t("support.context", { ref: thread.bookingReference })}</span>
          <Link href="/support" className="cz-link cz-small">
            <X size={12} aria-hidden style={{ verticalAlign: "-1px" }} /> {t("support.context.remove")}
          </Link>
        </p>
      )}

      <div className="cz-chat" role="log" aria-live="polite" aria-label={t("support.title")}>
        {thread.messages.length === 0 && <p className="cz-muted">{t("support.empty")}</p>}
        {thread.messages.map((m) => (
          <div key={m.id} className="cz-msg" data-role={m.role}>
            {m.role !== "system" && <small>{t(`support.role.${m.role}`)} · {formatInstant(m.createdAt, locale)}</small>}
            {m.role === "system"
              ? m.text === "ticket_created" || m.text === "ticket_open"
                ? t(`support.sys.${m.text}`)
                : m.text
              : m.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {escalated && (
        <p className="cz-notice cz-notice--info" role="status">
          <Headset size={18} aria-hidden /> {t("support.ticket.open", { ref: thread.ticketReference ?? "" })}
        </p>
      )}

      <div className="cz-row" style={{ gap: 6, flexWrap: "wrap" }} aria-label={t("support.title")}>
        {TOPICS.map((k) => (
          <button key={k} type="button" className="cz-chip cz-chip--sm" onClick={() => setDraft(t(k) + ": ")}>
            {t(k)}
          </button>
        ))}
      </div>

      <ActionForm action={sendSupportMessageAction} resetOnSuccess onDone={() => setDraft("")}>
        <input type="hidden" name="threadId" value={thread.id} />
        <label className="cz-field">
          <span className="cz-sr-only">{t("support.input")}</span>
          <textarea
            className="cz-textarea"
            name="text"
            rows={3}
            maxLength={2000}
            required
            placeholder={t("support.input")}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <SubmitButton className="cz-btn">
          <Send size={16} aria-hidden className="cz-flip" /> {t("support.send")}
        </SubmitButton>
      </ActionForm>

      {!escalated && (
        <ActionForm action={escalateTicketAction} className="cz-stack cz-stack--sm">
          <input type="hidden" name="threadId" value={thread.id} />
          <SubmitButton className="cz-btn cz-btn--outline">
            <Headset size={16} aria-hidden /> {t("support.human")}
          </SubmitButton>
          <p className="cz-small cz-muted">{t("support.human.note")}</p>
        </ActionForm>
      )}
    </div>
  );
}
