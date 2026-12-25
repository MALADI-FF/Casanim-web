-- Super Admin dashboard: audited administrative functions.
--
-- WHY: `authenticated` currently holds only SELECT on most tables (facilities, pitches, reviews,
-- disputes, support_*, profiles, audit_logs ...), so an admin cannot write through plain table
-- updates even though RLS policies allow it. Instead of widening table grants, every privileged
-- admin write goes through one of the functions below.
--
-- SECURITY MODEL
--   * SECURITY DEFINER, search_path = '' (all objects schema-qualified).
--   * Every function first calls private.admin_guard(), which requires an active `super_admin`
--     profile (private.is_admin()). Any other caller gets SQLSTATE 42501.
--   * EXECUTE is revoked from PUBLIC/anon and granted to `authenticated` only.
--   * Every change writes a row to public.audit_logs (before/after) in the same transaction.
--   * No function touches payment records, creates refunds or fabricates payments.
--     Booking transitions are limited to existing lifecycle states.
--
-- This migration changes no tables, columns, grants on tables, RLS policies or existing data.

create or replace function private.admin_guard()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden: super_admin role required' using errcode = '42501';
  end if;
end $$;

create or replace function private.admin_audit(
  p_action text, p_entity_type text, p_entity_id text, p_before jsonb, p_after jsonb
) returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, before_data, after_data)
  values ((select auth.uid()), p_action, p_entity_type, p_entity_id, p_before, p_after);
$$;

-- ---------------------------------------------------------------- facilities
create or replace function public.admin_set_facility_status(p_facility_id uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old public.facilities%rowtype;
begin
  perform private.admin_guard();
  if p_status not in ('under_review','approved','rejected','suspended','closed') then
    raise exception 'invalid facility status: %', p_status using errcode = '22023';
  end if;
  select * into v_old from public.facilities where id = p_facility_id for update;
  if not found then raise exception 'facility not found' using errcode = 'P0002'; end if;
  update public.facilities set
    status = p_status,
    verified_at = case when p_status = 'approved' then now() else verified_at end,
    verified_by = case when p_status = 'approved' then (select auth.uid()) else verified_by end,
    updated_at = now()
  where id = p_facility_id;
  perform private.admin_audit('facility.status_changed', 'facility', p_facility_id::text,
    jsonb_build_object('status', v_old.status),
    jsonb_build_object('status', p_status, 'note', p_note));
end $$;

create or replace function public.admin_update_facility(p_facility_id uuid, p_changes jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old public.facilities%rowtype; v_amenities text[];
begin
  perform private.admin_guard();
  select * into v_old from public.facilities where id = p_facility_id for update;
  if not found then raise exception 'facility not found' using errcode = 'P0002'; end if;
  if p_changes ? 'name' and btrim(coalesce(p_changes->>'name','')) = '' then
    raise exception 'facility name is required' using errcode = '22023';
  end if;
  if p_changes ? 'amenities' then
    select coalesce(array_agg(btrim(x)) filter (where btrim(x) <> ''), '{}') into v_amenities
    from jsonb_array_elements_text(p_changes->'amenities') x;
  end if;
  update public.facilities set
    name = case when p_changes ? 'name' then btrim(p_changes->>'name') else name end,
    description = case when p_changes ? 'description' then nullif(btrim(p_changes->>'description'),'') else description end,
    address = case when p_changes ? 'address' then btrim(p_changes->>'address') else address end,
    neighborhood = case when p_changes ? 'neighborhood' then nullif(btrim(p_changes->>'neighborhood'),'') else neighborhood end,
    city = case when p_changes ? 'city' then btrim(p_changes->>'city') else city end,
    contact_phone = case when p_changes ? 'contact_phone' then nullif(btrim(p_changes->>'contact_phone'),'') else contact_phone end,
    amenities = case when p_changes ? 'amenities' then v_amenities else amenities end,
    updated_at = now()
  where id = p_facility_id;
  perform private.admin_audit('facility.updated', 'facility', p_facility_id::text,
    to_jsonb(v_old) - 'opening_hours', p_changes);
end $$;

-- ------------------------------------------------------------------- pitches
create or replace function public.admin_set_pitch_status(p_pitch_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  perform private.admin_guard();
  if p_status not in ('draft','pending_approval','published','maintenance','inactive') then
    raise exception 'invalid pitch status: %', p_status using errcode = '22023';
  end if;
  select status into v_old from public.pitches where id = p_pitch_id for update;
  if not found then raise exception 'pitch not found' using errcode = 'P0002'; end if;
  update public.pitches set status = p_status where id = p_pitch_id;
  perform private.admin_audit('pitch.status_changed', 'pitch', p_pitch_id::text,
    jsonb_build_object('status', v_old), jsonb_build_object('status', p_status));
end $$;

create or replace function public.admin_set_pitch_category(p_pitch_id uuid, p_category text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  perform private.admin_guard();
  if p_category not in ('5v5','7v7','9v9','11v11') then
    raise exception 'invalid pitch category: %', p_category using errcode = '22023';
  end if;
  select category into v_old from public.pitches where id = p_pitch_id for update;
  if not found then raise exception 'pitch not found' using errcode = 'P0002'; end if;
  update public.pitches set category = p_category where id = p_pitch_id;
  perform private.admin_audit('pitch.category_changed', 'pitch', p_pitch_id::text,
    jsonb_build_object('category', v_old), jsonb_build_object('category', p_category));
end $$;

create or replace function public.admin_review_pitch_photo(p_photo_id uuid, p_decision text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  perform private.admin_guard();
  if p_decision not in ('pending','approved','rejected') then
    raise exception 'invalid photo decision: %', p_decision using errcode = '22023';
  end if;
  select approval_status into v_old from public.pitch_photos where id = p_photo_id for update;
  if not found then raise exception 'photo not found' using errcode = 'P0002'; end if;
  update public.pitch_photos set
    approval_status = p_decision,
    approved_by = case when p_decision = 'approved' then (select auth.uid()) else null end,
    approved_at = case when p_decision = 'approved' then now() else null end
  where id = p_photo_id;
  perform private.admin_audit('pitch_photo.reviewed', 'pitch_photo', p_photo_id::text,
    jsonb_build_object('approval_status', v_old), jsonb_build_object('approval_status', p_decision));
end $$;

-- ------------------------------------------------------------------ partners
create or replace function public.admin_set_partner_status(p_partner_id uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  perform private.admin_guard();
  if p_status not in ('pending','active','suspended','rejected') then
    raise exception 'invalid partner status: %', p_status using errcode = '22023';
  end if;
  select status into v_old from public.partner_accounts where id = p_partner_id for update;
  if not found then raise exception 'partner account not found' using errcode = 'P0002'; end if;
  update public.partner_accounts set
    status = p_status,
    approved_by = case when p_status = 'active' and approved_by is null then (select auth.uid()) else approved_by end,
    approved_at = case when p_status = 'active' and approved_at is null then now() else approved_at end
  where id = p_partner_id;
  perform private.admin_audit('partner.status_changed', 'partner_account', p_partner_id::text,
    jsonb_build_object('status', v_old), jsonb_build_object('status', p_status, 'note', p_note));
end $$;

-- Records the vetting decision only. It does NOT create a partner account, auth user or
-- membership: partner provisioning remains a controlled CASANIM process.
create or replace function public.admin_review_partner_application(p_id uuid, p_status text, p_notes text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old public.partner_applications%rowtype;
begin
  perform private.admin_guard();
  if p_status not in ('submitted','contacted','inspection_pending','approved','rejected') then
    raise exception 'invalid application status: %', p_status using errcode = '22023';
  end if;
  if p_status in ('approved','rejected') and btrim(coalesce(p_notes,'')) = '' then
    raise exception 'a decision note is required' using errcode = '22023';
  end if;
  select * into v_old from public.partner_applications where id = p_id for update;
  if not found then raise exception 'application not found' using errcode = 'P0002'; end if;
  update public.partner_applications set
    status = p_status,
    assigned_admin = (select auth.uid()),
    decision_notes = coalesce(nullif(btrim(p_notes),''), decision_notes)
  where id = p_id;
  perform private.admin_audit('partner_application.reviewed', 'partner_application', p_id::text,
    jsonb_build_object('status', v_old.status, 'decision_notes', v_old.decision_notes),
    jsonb_build_object('status', p_status, 'decision_notes', p_notes));
end $$;

-- ---------------------------------------------------------------- customers
create or replace function public.admin_set_account_status(p_user_id uuid, p_status text, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old public.profiles%rowtype;
begin
  perform private.admin_guard();
  if p_status not in ('active','suspended') then
    raise exception 'invalid account status: %', p_status using errcode = '22023';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'you cannot change your own account status' using errcode = '42501';
  end if;
  if p_status = 'suspended' and btrim(coalesce(p_reason,'')) = '' then
    raise exception 'a reason is required to suspend an account' using errcode = '22023';
  end if;
  select * into v_old from public.profiles where id = p_user_id for update;
  if not found then raise exception 'profile not found' using errcode = 'P0002'; end if;
  if v_old.role = 'super_admin' then
    raise exception 'super_admin accounts cannot be changed from the dashboard' using errcode = '42501';
  end if;
  update public.profiles set status = p_status, updated_at = now() where id = p_user_id;
  perform private.admin_audit('account.status_changed', 'profile', p_user_id::text,
    jsonb_build_object('status', v_old.status),
    jsonb_build_object('status', p_status, 'reason', p_reason));
end $$;

create or replace function public.admin_clear_incident(p_incident_id uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  perform private.admin_guard();
  if btrim(coalesce(p_note,'')) = '' then
    raise exception 'a note is required to clear an incident' using errcode = '22023';
  end if;
  select status into v_old from public.customer_incidents where id = p_incident_id for update;
  if not found then raise exception 'incident not found' using errcode = 'P0002'; end if;
  update public.customer_incidents set status = 'cleared' where id = p_incident_id;
  perform private.admin_audit('incident.cleared', 'customer_incident', p_incident_id::text,
    jsonb_build_object('status', v_old), jsonb_build_object('status', 'cleared', 'note', p_note));
end $$;

-- ------------------------------------------------------------------ bookings
create or replace function public.admin_add_booking_note(p_booking_id uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.admin_guard();
  if btrim(coalesce(p_note,'')) = '' then raise exception 'note is empty' using errcode = '22023'; end if;
  if not exists (select 1 from public.bookings where id = p_booking_id) then
    raise exception 'booking not found' using errcode = 'P0002';
  end if;
  insert into public.booking_events(booking_id, actor_id, event_type, note)
  values (p_booking_id, (select auth.uid()), 'admin_note', btrim(p_note));
  perform private.admin_audit('booking.note_added', 'booking', p_booking_id::text, null, jsonb_build_object('note', p_note));
end $$;

-- Moves a booking to the existing `under_review` state (the status trigger notifies the customer).
create or replace function public.admin_flag_booking_review(p_booking_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_status public.booking_status;
begin
  perform private.admin_guard();
  if btrim(coalesce(p_reason,'')) = '' then raise exception 'a reason is required' using errcode = '22023'; end if;
  select status into v_status from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'booking not found' using errcode = 'P0002'; end if;
  if v_status not in ('confirmed','in_progress','completed','no_show') then
    raise exception 'a % booking cannot be placed under review', v_status using errcode = '22023';
  end if;
  update public.bookings set status = 'under_review', updated_at = now() where id = p_booking_id;
  insert into public.booking_events(booking_id, actor_id, event_type, note)
  values (p_booking_id, (select auth.uid()), 'admin_review_opened', btrim(p_reason));
  perform private.admin_audit('booking.review_opened', 'booking', p_booking_id::text,
    jsonb_build_object('status', v_status), jsonb_build_object('status', 'under_review', 'reason', p_reason));
end $$;

-- Closes an `under_review` booking with an outcome. Payment fields are never modified here.
create or replace function public.admin_resolve_booking_review(p_booking_id uuid, p_outcome text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.bookings%rowtype;
begin
  perform private.admin_guard();
  if p_outcome not in ('completed','no_show','cancelled') then
    raise exception 'invalid outcome: %', p_outcome using errcode = '22023';
  end if;
  if btrim(coalesce(p_note,'')) = '' then raise exception 'a decision note is required' using errcode = '22023'; end if;
  select * into v from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'booking not found' using errcode = 'P0002'; end if;
  if v.status <> 'under_review' then
    raise exception 'only bookings under review can be resolved here' using errcode = '22023';
  end if;
  if p_outcome = 'cancelled' and v.payment_method = 'online_card' and v.payment_status in ('authorized','paid','partially_refunded') then
    raise exception 'refund_required: a paid online booking cannot be cancelled without the refund workflow' using errcode = '22023';
  end if;
  update public.bookings set
    status = p_outcome::public.booking_status,
    completed_at = case when p_outcome = 'completed' then coalesce(completed_at, now()) else completed_at end,
    cancelled_at = case when p_outcome = 'cancelled' then now() else cancelled_at end,
    cancellation_reason = case when p_outcome = 'cancelled' then btrim(p_note) else cancellation_reason end,
    updated_at = now()
  where id = p_booking_id;
  insert into public.booking_events(booking_id, actor_id, event_type, note)
  values (p_booking_id, (select auth.uid()), 'admin_review_resolved', p_outcome || ': ' || btrim(p_note));
  perform private.admin_audit('booking.review_resolved', 'booking', p_booking_id::text,
    jsonb_build_object('status', 'under_review'), jsonb_build_object('status', p_outcome, 'note', p_note));
end $$;

-- Admin cancellation: only when no money has been captured or authorised.
create or replace function public.admin_cancel_booking(p_booking_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.bookings%rowtype;
begin
  perform private.admin_guard();
  if btrim(coalesce(p_reason,'')) = '' then raise exception 'a reason is required' using errcode = '22023'; end if;
  select * into v from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'booking not found' using errcode = 'P0002'; end if;
  if v.status not in ('pending_confirmation','confirmed') then
    raise exception 'a % booking cannot be cancelled by an administrator', v.status using errcode = '22023';
  end if;
  if v.payment_method = 'online_card' and v.payment_status not in ('pending','failed') then
    raise exception 'refund_required: a paid online booking cannot be cancelled without the refund workflow' using errcode = '22023';
  end if;
  update public.bookings set status = 'cancelled', cancelled_at = now(),
    cancellation_reason = btrim(p_reason), updated_at = now() where id = p_booking_id;
  insert into public.booking_events(booking_id, actor_id, event_type, note)
  values (p_booking_id, (select auth.uid()), 'admin_cancelled', btrim(p_reason));
  perform private.admin_audit('booking.cancelled', 'booking', p_booking_id::text,
    jsonb_build_object('status', v.status), jsonb_build_object('status', 'cancelled', 'reason', p_reason));
end $$;

-- ------------------------------------------------------- reviews and disputes
create or replace function public.admin_set_review_status(p_review_id uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old text;
begin
  perform private.admin_guard();
  if p_status not in ('published','hidden') then
    raise exception 'invalid review status: %', p_status using errcode = '22023';
  end if;
  if p_status = 'hidden' and btrim(coalesce(p_note,'')) = '' then
    raise exception 'a reason is required to hide a review' using errcode = '22023';
  end if;
  select status into v_old from public.reviews where id = p_review_id for update;
  if not found then raise exception 'review not found' using errcode = 'P0002'; end if;
  update public.reviews set status = p_status where id = p_review_id;
  perform private.admin_audit('review.moderated', 'review', p_review_id::text,
    jsonb_build_object('status', v_old), jsonb_build_object('status', p_status, 'note', p_note));
end $$;

create or replace function public.admin_update_dispute(p_dispute_id uuid, p_status text, p_resolution text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.disputes%rowtype;
begin
  perform private.admin_guard();
  if p_status not in ('open','under_review','resolved','rejected') then
    raise exception 'invalid dispute status: %', p_status using errcode = '22023';
  end if;
  if p_status in ('resolved','rejected') and btrim(coalesce(p_resolution,'')) = '' then
    raise exception 'a resolution note is required' using errcode = '22023';
  end if;
  select * into v from public.disputes where id = p_dispute_id for update;
  if not found then raise exception 'dispute not found' using errcode = 'P0002'; end if;
  update public.disputes set
    status = p_status,
    resolution = coalesce(nullif(btrim(p_resolution),''), resolution),
    assigned_admin = coalesce(assigned_admin, (select auth.uid())),
    resolved_at = case when p_status in ('resolved','rejected') then now() else null end
  where id = p_dispute_id;
  perform private.admin_audit('dispute.updated', 'dispute', p_dispute_id::text,
    jsonb_build_object('status', v.status, 'resolution', v.resolution),
    jsonb_build_object('status', p_status, 'resolution', p_resolution));
  insert into public.notifications(user_id, notification_type, title, body, payload)
  select v.customer_id, 'dispute_update', 'Update on your report',
         'CASANIM has updated the status of your report.', jsonb_build_object('dispute_id', p_dispute_id)
  where p_status in ('resolved','rejected');
end $$;

-- ------------------------------------------------------------------ support
create or replace function public.admin_assign_ticket(p_ticket_id uuid, p_admin_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old uuid;
begin
  perform private.admin_guard();
  if p_admin_id is not null and not exists (
    select 1 from public.profiles where id = p_admin_id and role = 'super_admin' and status = 'active') then
    raise exception 'assignee must be an active super_admin' using errcode = '22023';
  end if;
  select assigned_admin into v_old from public.support_tickets where id = p_ticket_id for update;
  if not found then raise exception 'ticket not found' using errcode = 'P0002'; end if;
  update public.support_tickets set assigned_admin = p_admin_id, updated_at = now() where id = p_ticket_id;
  perform private.admin_audit('ticket.assigned', 'support_ticket', p_ticket_id::text,
    jsonb_build_object('assigned_admin', v_old), jsonb_build_object('assigned_admin', p_admin_id));
end $$;

create or replace function public.admin_set_ticket_status(p_ticket_id uuid, p_status text, p_priority text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.support_tickets%rowtype;
begin
  perform private.admin_guard();
  if p_status not in ('open','in_progress','resolved','closed') then
    raise exception 'invalid ticket status: %', p_status using errcode = '22023';
  end if;
  if p_priority is not null and p_priority not in ('low','normal','high','urgent') then
    raise exception 'invalid priority: %', p_priority using errcode = '22023';
  end if;
  select * into v from public.support_tickets where id = p_ticket_id for update;
  if not found then raise exception 'ticket not found' using errcode = 'P0002'; end if;
  update public.support_tickets set status = p_status, priority = coalesce(p_priority, priority), updated_at = now()
  where id = p_ticket_id;
  perform private.admin_audit('ticket.updated', 'support_ticket', p_ticket_id::text,
    jsonb_build_object('status', v.status, 'priority', v.priority),
    jsonb_build_object('status', p_status, 'priority', coalesce(p_priority, v.priority)));
end $$;

create or replace function public.admin_reply_ticket(p_ticket_id uuid, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.support_tickets%rowtype;
begin
  perform private.admin_guard();
  if btrim(coalesce(p_message,'')) = '' then raise exception 'message is empty' using errcode = '22023'; end if;
  select * into v from public.support_tickets where id = p_ticket_id for update;
  if not found then raise exception 'ticket not found' using errcode = 'P0002'; end if;
  if v.status = 'closed' then raise exception 'ticket is closed' using errcode = '22023'; end if;
  insert into public.support_messages(ticket_id, sender_id, sender_type, message)
  values (p_ticket_id, (select auth.uid()), 'admin', btrim(p_message));
  update public.support_tickets set
    status = case when status = 'open' then 'in_progress' else status end,
    assigned_admin = coalesce(assigned_admin, (select auth.uid())),
    updated_at = now()
  where id = p_ticket_id;
  insert into public.notifications(user_id, notification_type, title, body, payload)
  values (v.requester_id, 'support_reply', 'CASANIM support replied', left(btrim(p_message), 140),
          jsonb_build_object('ticket_id', p_ticket_id));
  perform private.admin_audit('ticket.replied', 'support_ticket', p_ticket_id::text, null,
    jsonb_build_object('length', char_length(p_message)));
end $$;

-- ----------------------------------------------------------------- settings
create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v_old jsonb;
begin
  perform private.admin_guard();
  select value into v_old from public.platform_settings where key = p_key for update;
  if not found then raise exception 'unknown setting: %', p_key using errcode = 'P0002'; end if;
  if jsonb_typeof(p_value) is distinct from jsonb_typeof(v_old) then
    raise exception 'setting % expects a % value', p_key, jsonb_typeof(v_old) using errcode = '22023';
  end if;
  if p_key = 'monetization_model' and p_value #>> '{}' not in ('undecided','commission','maintenance_fee') then
    raise exception 'invalid monetization model' using errcode = '22023';
  elsif p_key = 'commission_percent' and ((p_value #>> '{}')::numeric < 0 or (p_value #>> '{}')::numeric > 100) then
    raise exception 'commission must be between 0 and 100' using errcode = '22023';
  elsif jsonb_typeof(p_value) = 'number' and (p_value #>> '{}')::numeric < 0 then
    raise exception 'value must not be negative' using errcode = '22023';
  elsif p_key = 'customer_allowed_durations_minutes' and (
      jsonb_array_length(p_value) = 0 or exists (select 1 from jsonb_array_elements(p_value) e where jsonb_typeof(e) <> 'number' or (e #>> '{}')::numeric <= 0)) then
    raise exception 'durations must be a non-empty list of positive numbers' using errcode = '22023';
  end if;
  update public.platform_settings set value = p_value, updated_by = (select auth.uid()), updated_at = now() where key = p_key;
  perform private.admin_audit('setting.changed', 'platform_setting', p_key,
    jsonb_build_object('value', v_old), jsonb_build_object('value', p_value));
end $$;

-- ------------------------------------------------------------------- grants
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'admin\_%'
  loop
    execute format('revoke all on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated', r.sig);
  end loop;
end $$;

revoke all on function private.admin_guard() from public, anon, authenticated;
revoke all on function private.admin_audit(text, text, text, jsonb, jsonb) from public, anon, authenticated;
