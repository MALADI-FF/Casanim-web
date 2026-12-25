import { all } from "@/modules/admin/lib/db";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, Notice, PageHeader } from "@/modules/admin/components/ui";
import { fmtDateTime } from "@/modules/admin/lib/format";

export const metadata = { title: "Settings" };

const GROUPS: Array<{ title: string; note: string; keys: string[] }> = [
  { title: "Booking policy", note: "Rules applied by the booking functions in the database.", keys: ["customer_allowed_durations_minutes", "customer_booking_window_days", "recurring_booking_window_days", "online_cancellation_free_hours", "arrival_grace_minutes", "pay_at_facility_confirmation_minutes", "pay_at_facility_reminder_minutes", "booking_reminders_hours"] },
  { title: "Monetisation and commission", note: "The business model is still undecided. Changing it affects how finance estimates are shown, not past records.", keys: ["monetization_model", "commission_percent", "maintenance_fee_mad"] },
];

export default async function SettingsPage() {
  const res = await all("platform_settings", "*");
  const byKey = new Map(res.rows.map((r) => [r.key, r]));
  const known = new Set(GROUPS.flatMap((g) => g.keys));
  const other = res.rows.filter((r) => !known.has(r.key));
  const groups = [...GROUPS, ...(other.length ? [{ title: "Other settings", note: "", keys: other.map((o) => o.key) }] : [])];

  return (
    <div>
      <PageHeader eyebrow="BUSINESS" title="Platform settings" subtitle="Operational rules stored in the database. Every change is validated by the database and recorded in the audit log." />
      <Notice>Only super administrators can edit these values. Authentication keys, service credentials and role assignments are <b>not</b> configurable here by design.</Notice>
      {res.error ? <ErrorBox message={res.error} /> : res.rows.length === 0 ? <Card><Empty title="No settings found" /></Card> : groups.map((g) => (
        <Card key={g.title} title={g.title}>
          {g.note && <p className="ca-muted">{g.note}</p>}
          <div className="ca-settings">
            {g.keys.map((k) => byKey.get(k)).filter((s): s is NonNullable<typeof s> => Boolean(s)).map((s) => (
              <div className="ca-setting" key={s.key}>
                <div><b>{s.key.replaceAll("_", " ")}</b><p className="ca-muted">{s.description}</p><small className="ca-muted">Updated {fmtDateTime(s.updated_at)}</small></div>
                <ActionForm fn="admin_set_setting" fields={{ p_key: s.key }} submit="Save" tone="primary" inline confirm={`Change “${s.key}”? This affects live platform behaviour.`}>
                  <input name="p_value" defaultValue={JSON.stringify(s.value)} aria-label={`${s.key} value (JSON)`} spellCheck={false} />
                </ActionForm>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
