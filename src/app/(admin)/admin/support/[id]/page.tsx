import Link from "next/link";
import { notFound } from "next/navigation";
import { all, byIds, one } from "@/modules/admin/lib/db";
import { requireSuperAdmin } from "@/lib/auth/session";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, KeyValues, PageHeader, Pill } from "@/modules/admin/components/ui";
import { fmtDateTime, label } from "@/modules/admin/lib/format";
import { isUuid } from "@/modules/admin/lib/params";

export async function generateMetadata() { return { title: "Support ticket" }; }

export default async function TicketDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const me = await requireSuperAdmin(`/admin/support/${id}`);
  const { row: t, error } = await one("support_tickets", id);
  if (error) return <ErrorBox message={error} />;
  if (!t) notFound();

  const [messages, requester, partner, booking, admins] = await Promise.all([
    all("support_messages", "*", [{ col: "ticket_id", op: "eq", value: id }]),
    one("profiles", t.requester_id, "id,full_name,email,role"),
    t.partner_account_id ? one("partner_accounts", t.partner_account_id, "id,display_name") : Promise.resolve({ row: null }),
    t.booking_id ? one("bookings", t.booking_id, "id,booking_code") : Promise.resolve({ row: null }),
    all("profiles", "id,full_name,email", [{ col: "role", op: "eq", value: "super_admin" }, { col: "status", op: "eq", value: "active" }]),
  ]);
  const thread = [...messages.rows].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const senders = await byIds("profiles", thread.map((m) => m.sender_id), "id,full_name");
  const closed = t.status === "closed";

  return (
    <div>
      <PageHeader back={{ href: "/admin/support", label: "Support" }} eyebrow={t.partner_account_id ? "PARTNER TICKET · PRIORITY SUPPORT" : "CUSTOMER TICKET"} title={t.subject} subtitle={`${label(t.category)} · opened ${fmtDateTime(t.created_at)}`} actions={<><Pill value={t.priority} /><Pill value={t.status} /></>} />
      <div className="ca-two-col">
        <Card title="Conversation">
          {thread.length === 0 ? <Empty title="No messages yet" hint="Reply below to start the conversation." /> : (
            <ul className="ca-chat">
              {thread.map((m) => (
                <li key={m.id} className={`ca-msg ca-msg-${m.sender_type}`}>
                  <div className="ca-msg-meta">{m.sender_type === "admin" ? "CASANIM" : m.sender_type === "ai" ? "AI assistant" : senders.get(m.sender_id)?.full_name || label(m.sender_type)} · {fmtDateTime(m.created_at)}</div>
                  <div>{m.message}</div>
                </li>
              ))}
            </ul>
          )}
          {closed ? <p className="ca-muted">This ticket is closed. Reopen it to reply.</p> : (
            <ActionForm fn="admin_reply_ticket" fields={{ p_ticket_id: id }} submit="Send reply" tone="primary" resetOnSuccess>
              <label>Reply to the requester (they are notified in the app)<textarea name="p_message" rows={3} required /></label>
            </ActionForm>
          )}
        </Card>
        <div>
          <Card title="Handle ticket">
            <ActionForm fn="admin_set_ticket_status" fields={{ p_ticket_id: id }} submit="Update ticket">
              <label>Status<select name="p_status" defaultValue={t.status}>{["open", "in_progress", "resolved", "closed"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
              <label>Priority<select name="p_priority" defaultValue={t.priority}>{["low", "normal", "high", "urgent"].map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
            </ActionForm>
            <ActionForm fn="admin_assign_ticket" fields={{ p_ticket_id: id }} submit="Assign">
              <label>Assignee<select name="p_admin_id" defaultValue={t.assigned_admin ?? ""}><option value="">Unassigned</option>{admins.rows.map((a) => <option key={a.id} value={a.id}>{a.full_name || a.email}{a.id === me.id ? " (me)" : ""}</option>)}</select></label>
            </ActionForm>
          </Card>
          <Card title="Context">
            <KeyValues items={[
              ["Requester", requester.row ? (requester.row.role === "customer" ? <Link key="r" className="ca-link" href={`/admin/customers/${requester.row.id}`}>{requester.row.full_name || requester.row.email}</Link> : requester.row.full_name || requester.row.email) : "—"],
              ["Partner", partner.row ? <Link key="p" className="ca-link" href={`/admin/partners/${partner.row.id}`}>{partner.row.display_name}</Link> : "—"],
              ["Booking", booking.row ? <Link key="b" className="ca-link" href={`/admin/bookings/${booking.row.id}`}>{booking.row.booking_code}</Link> : "—"],
              ["Last update", fmtDateTime(t.updated_at)],
            ]} />
          </Card>
        </div>
      </div>
    </div>
  );
}
