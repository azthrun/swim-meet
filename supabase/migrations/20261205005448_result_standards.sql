-- Result standards (#30): every standard one result is measured against, for the result
-- standards page. Like standard_progress, computed where date of birth lives (ADR 0002), and
-- only editors get rows: an age group, gender and standard times name the swimmer's age and
-- gender outright.

-- ---------------------------------------------------------------------------
-- The rows, for any caller-chosen entry; only the public wrapper below may call it
-- ---------------------------------------------------------------------------

-- One row per standard for an official, swum, individual result:
--   motivational (championship_code null): the levels for the age on the meet's first day,
--     the same age standard_progress uses;
--   championship: each championship that starts after the swim, with its kinds for the age on
--     its starts_on. The event, and so the course, must match.
-- result_time_cs is the result's official time, on every row. age_on is the date the age was
-- taken on. No rows when date of birth or gender is missing, when there is no age group for the
-- age, or when the result is not official, swum and individual.
create function private.result_standards(p_entry_id uuid)
returns table (
  championship_code text,
  level_code text,
  kind_code text,
  age_group_code text,
  gender_code text,
  age_on date,
  time_cs integer,
  result_time_cs integer
)
language sql stable security definer set search_path = '' as $$
  with swum as (
    select e.event_id, e.swim_date, m.start_date, r.official_time_cs as time_cs,
      sp.date_of_birth, sp.gender_code
    from public.entries e
    join public.results r on r.entry_id = e.id
    join public.meets m on m.id = e.meet_id
    join public.events ev on ev.id = e.event_id
    join public.strokes s on s.code = ev.stroke_code
    join public.swimmer_private sp on sp.swimmer_id = e.swimmer_id
    where e.id = p_entry_id
      and r.status_code = 'SWUM'
      and r.official_time_cs is not null
      and not s.is_relay
      and sp.date_of_birth is not null
      and sp.gender_code is not null
  )
  select null::text, ms.level_code, null::text, ag.code, w.gender_code, w.start_date, ms.time_cs, w.time_cs
  from swum w
  join public.age_groups ag
    on extract(year from age(w.start_date, w.date_of_birth))::integer between ag.min_age and ag.max_age
  join public.motivational_standards ms
    on ms.event_id = w.event_id and ms.age_group_code = ag.code and ms.gender_code = w.gender_code
  union all
  select c.code, null::text, cs.kind_code, ag.code, w.gender_code, c.starts_on, cs.time_cs, w.time_cs
  from swum w
  join public.championships c on c.starts_on > w.swim_date
  join public.age_groups ag
    on extract(year from age(c.starts_on, w.date_of_birth))::integer between ag.min_age and ag.max_age
  join public.championship_standards cs
    on cs.championship_code = c.code and cs.event_id = w.event_id
    and cs.age_group_code = ag.code and cs.gender_code = w.gender_code;
$$;

revoke execute on function private.result_standards(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- What the API may ask
-- ---------------------------------------------------------------------------

-- Editors of the entry's swimmer only; anyone else gets no rows.
create function public.result_standards(p_entry_id uuid)
returns table (
  championship_code text,
  level_code text,
  kind_code text,
  age_group_code text,
  gender_code text,
  age_on date,
  time_cs integer,
  result_time_cs integer
)
language sql stable security definer set search_path = '' as $$
  select r.*
  from private.result_standards(p_entry_id) r
  where private.can_edit_entry(p_entry_id);
$$;

revoke execute on function public.result_standards(uuid) from public, anon;
grant execute on function public.result_standards(uuid) to authenticated;
