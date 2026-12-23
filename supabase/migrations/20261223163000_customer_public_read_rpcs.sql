-- Public customer catalogue RPCs.
-- Public wrappers are SECURITY INVOKER. The only privileged reads live in private-schema
-- functions, which return only public slot availability and aggregate platform counts.

create or replace function private.get_pitch_availability(
  p_pitch_id uuid,
  p_from_date date,
  p_days integer default 14
)
returns table (day date, starts_at timestamptz, ends_at timestamptz, status text, price_mad numeric)
language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is not null and not exists (
    select 1 from public.profiles p where p.id = v_user and p.status = 'active'
  ) then
    return;
  end if;

  return query
  with target_pitch as (
    select p.id, p.base_price_mad
    from public.pitches p
    join public.facilities f on f.id = p.facility_id
    where p.id = p_pitch_id and p.status = 'published' and f.status = 'approved'
  ),
  requested_days as (
    select (p_from_date + g.offset_days)::date as day
    from generate_series(0, least(greatest(coalesce(p_days, 1), 1), 14) - 1) as g(offset_days)
  ),
  candidates as (
    select
      t.id as pitch_id,
      d.day,
      ((d.day::timestamp + r.opens_at + make_interval(mins => s.offset_minutes)) at time zone 'Africa/Casablanca') as starts_at,
      ((d.day::timestamp + r.opens_at + make_interval(mins => s.offset_minutes + 60)) at time zone 'Africa/Casablanca') as ends_at,
      t.base_price_mad
    from target_pitch t
    cross join requested_days d
    join public.pitch_availability_rules r
      on r.pitch_id = t.id
     and r.weekday = extract(dow from d.day)::smallint
     and r.is_active = true
    cross join lateral generate_series(
      0,
      greatest(floor(extract(epoch from (r.closes_at - r.opens_at)) / 60)::integer - 60, -1),
      greatest(r.slot_interval_minutes, 60)
    ) as s(offset_minutes)
  )
  select
    c.day, c.starts_at, c.ends_at,
    case
      when c.starts_at <= now() then 'past'
      when exists (
        select 1 from public.bookings b
        where b.pitch_id = c.pitch_id
          and b.status::text in ('pending_confirmation', 'confirmed', 'in_progress')
          and b.starts_at < c.ends_at and b.ends_at > c.starts_at
      ) then 'unavailable'
      when exists (
        select 1 from public.pitch_blocks pb
        where pb.pitch_id = c.pitch_id
          and pb.starts_at < c.ends_at and pb.ends_at > c.starts_at
      ) then 'unavailable'
      else 'available'
    end,
    coalesce((
      select pp.price_mad from public.pitch_pricing pp
      where pp.pitch_id = c.pitch_id and pp.duration_minutes = 60
        and (pp.valid_from is null or pp.valid_from <= c.starts_at)
        and (pp.valid_until is null or pp.valid_until > c.starts_at)
      order by pp.valid_from desc nulls last limit 1
    ), c.base_price_mad)
  from candidates c
  order by c.day, c.starts_at;
end;
$function$;

create or replace function private.get_public_stats()
returns table (facilities bigint, pitches bigint, completed_bookings bigint)
language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is not null and not exists (
    select 1 from public.profiles p where p.id = v_user and p.status = 'active'
  ) then
    return;
  end if;
  return query
  select
    (select count(*) from public.facilities f where f.status = 'approved'),
    (select count(*) from public.pitches p join public.facilities f on f.id = p.facility_id where p.status = 'published' and p.category = '5v5' and f.status = 'approved'),
    (select count(*) from public.bookings b join public.pitches p on p.id = b.pitch_id join public.facilities f on f.id = p.facility_id where b.status::text = 'completed' and p.status = 'published' and f.status = 'approved');
end;
$function$;

revoke all on function private.get_pitch_availability(uuid, date, integer) from public;
revoke all on function private.get_public_stats() from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.is_admin() to anon;
grant execute on function private.can_access_facility(uuid) to anon;
grant execute on function private.get_pitch_availability(uuid, date, integer) to anon, authenticated;
grant execute on function private.get_public_stats() to anon, authenticated;

create or replace function public.get_pitch_availability(
  p_pitch_id uuid, p_from_date date, p_days integer default 14
)
returns table (day date, starts_at timestamptz, ends_at timestamptz, status text, price_mad numeric)
language sql stable security invoker set search_path = ''
as $function$
  select * from private.get_pitch_availability(p_pitch_id, p_from_date, p_days);
$function$;

create or replace function public.get_public_stats()
returns table (facilities bigint, pitches bigint, completed_bookings bigint)
language sql stable security invoker set search_path = ''
as $function$
  select * from private.get_public_stats();
$function$;

revoke all on function public.get_pitch_availability(uuid, date, integer) from public;
revoke all on function public.get_public_stats() from public;
grant execute on function public.get_pitch_availability(uuid, date, integer) to anon, authenticated;
grant execute on function public.get_public_stats() to anon, authenticated;
