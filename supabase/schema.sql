-- BEMEA Christmas Quest · shared leaderboard (Supabase / PostgreSQL)
-- Run in the Supabase SQL editor. The browser uses ONLY the anon key and can ONLY call the
-- SECURITY DEFINER functions below. Direct table access is blocked by RLS.
--
-- Server-side protections:
--   * The run start time is recorded by the server; the browser cannot backdate it.
--   * Reported active play time is clamped between a plausible minimum and the server-measured
--     wall-clock time, so a submitted time can never be faster than physically possible.
--   * The score is RECALCULATED on the server from validated, range-checked inputs.
--   * Each run has a secret token (returned once) needed to submit or delete it.
--   * Simple rate limits: max 5 run starts per display name per 10 minutes, one submission per run.
-- Limitations (be honest with players): a determined person could still script the browser.
-- This is a friendly internal competition, not an anti-cheat system.

-- Supabase keeps pgcrypto (gen_random_bytes, digest) in the "extensions" schema, so the functions
-- below search both "public" and "extensions".
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.runs (
  run_id            uuid primary key default gen_random_uuid(),
  run_token_hash    text not null,
  display_name      text not null check (char_length(display_name) between 2 and 24),
  started_at        timestamptz not null default now(),
  finished_at       timestamptz,
  status            text not null default 'started' check (status in ('started', 'completed', 'removed')),
  seconds           integer,
  hints             integer,
  presents          integer,
  levels_no_hint    integer,
  score             integer
);
create index if not exists runs_status_idx on public.runs (status);
create index if not exists runs_name_started_idx on public.runs (display_name, started_at);

alter table public.runs enable row level security;
-- No policies are created: anon/authenticated roles cannot select/insert/update/delete directly.
revoke all on public.runs from anon, authenticated;

-- Scoring constants (mirror of src/core/scoring.js)
create or replace function public._quest_score(p_levels_no_hint int, p_presents int, p_hints int, p_seconds int)
returns int language sql immutable as $$
  select greatest(0,
      10 * 1000
    + least(greatest(p_levels_no_hint, 0), 10) * 250
    + least(greatest(p_presents, 0), 10) * 100
    - greatest(p_hints, 0) * 100
    + case when p_seconds <= 1800 then 2000
           when p_seconds >= 5400 then 0
           else round(2000.0 * (5400 - p_seconds) / 3600.0)::int end
  );
$$;

-- Name + PIN (v1.3): the PIN lets a player continue on any computer. Only a bcrypt hash is stored.
alter table public.runs add column if not exists pin_hash text;
alter table public.runs add column if not exists progress jsonb;
alter table public.runs add column if not exists progress_at timestamptz;
create index if not exists runs_lower_name_idx on public.runs (lower(display_name)) where status = 'started';

-- Wrong-PIN counter per name: 8 wrong PINs lock that name for 15 minutes.
create table if not exists public.pin_attempts (
  name_key     text primary key,
  fails        integer not null default 0,
  locked_until timestamptz
);
alter table public.pin_attempts enable row level security;
revoke all on public.pin_attempts from anon, authenticated;

drop function if exists public.start_run(text);
create or replace function public.start_run(p_display_name text, p_pin text default null)
returns table (run_id uuid, run_token text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_display_name, ''), '[<>]', '', 'g'));
  v_token text := encode(gen_random_bytes(24), 'hex');
  v_id uuid;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 24 then raise exception 'Invalid display name'; end if;
  if p_pin is not null and p_pin !~ '^[0-9]{4}$' then raise exception 'PIN must be 4 digits'; end if;
  if (select count(*) from runs r where r.display_name = v_name and r.started_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Too many new runs. Please wait a few minutes.';
  end if;
  insert into runs (run_token_hash, display_name, pin_hash)
  values (encode(digest(v_token, 'sha256'), 'hex'), v_name, case when p_pin is null then null else crypt(p_pin, gen_salt('bf', 8)) end)
  returning runs.run_id into v_id;
  return query select v_id, v_token;
end; $$;

-- Saves the game state of an unfinished run (needs the run token).
create or replace function public.save_progress(p_run_id uuid, p_token text, p_state jsonb)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if p_state is null or octet_length(p_state::text) > 100000 then raise exception 'Invalid progress'; end if;
  update runs set progress = p_state, progress_at = now()
  where runs.run_id = p_run_id and status = 'started' and run_token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  return found;
end; $$;

-- Finds the newest unfinished run for this name + PIN. Returns nothing when not recognised (the
-- same answer whether the name or the PIN is wrong). Issues a fresh run token on success, so only
-- the computer that most recently continued can keep saving and submit the score.
create or replace function public.load_progress(p_display_name text, p_pin text)
returns table (run_id uuid, run_token text, state jsonb)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_key text := lower(btrim(coalesce(p_display_name, '')));
  v_lock timestamptz; v_fails int;
  v_run uuid; v_state jsonb;
  v_token text := encode(gen_random_bytes(24), 'hex');
begin
  select a.locked_until, a.fails into v_lock, v_fails from pin_attempts a where a.name_key = v_key;
  if v_lock is not null and v_lock > now() then raise exception 'Too many wrong PINs for this name. Please try again in 15 minutes.'; end if;
  if v_lock is not null then update pin_attempts set fails = 0, locked_until = null where name_key = v_key; end if;
  select r.run_id, r.progress into v_run, v_state from runs r
  where lower(r.display_name) = v_key and r.status = 'started' and r.pin_hash is not null
    and coalesce(p_pin, '') ~ '^[0-9]{4}$' and r.pin_hash = crypt(p_pin, r.pin_hash)
  order by r.started_at desc limit 1;
  if v_run is null then
    insert into pin_attempts as a (name_key, fails) values (v_key, 1)
    on conflict (name_key) do update set fails = a.fails + 1,
      locked_until = case when a.fails + 1 >= 8 then now() + interval '15 minutes' else null end;
    return;
  end if;
  delete from pin_attempts where name_key = v_key;
  update runs set run_token_hash = encode(digest(v_token, 'sha256'), 'hex') where runs.run_id = v_run;
  return query select v_run, v_token, v_state;
end; $$;

create or replace function public.submit_run(p_run_id uuid, p_token text, p_levels_no_hint int, p_presents int, p_hints int, p_client_seconds int)
returns table (score int, seconds int, rank_position bigint)
language plpgsql security definer set search_path = public, extensions as $$
declare
  r runs%rowtype;
  v_wall int; v_secs int; v_score int;
  c_min_seconds constant int := 480; -- nobody can genuinely finish ten levels and ten mini-games faster than this
begin
  select * into r from runs where runs.run_id = p_run_id for update;
  if not found or r.run_token_hash <> encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') then raise exception 'Unknown run'; end if;
  if r.status <> 'started' then raise exception 'Run already submitted'; end if;
  v_wall := extract(epoch from (now() - r.started_at))::int;
  if v_wall < c_min_seconds then raise exception 'Run finished implausibly fast'; end if;
  -- active play time (pauses excluded on the client) cannot be below the minimum or above wall-clock time
  v_secs := least(greatest(coalesce(p_client_seconds, v_wall), c_min_seconds), v_wall);
  if p_hints < 0 or p_hints > 30 or p_presents < 0 or p_presents > 10 or p_levels_no_hint < 0 or p_levels_no_hint > 10 then raise exception 'Invalid values'; end if;
  if p_levels_no_hint > 10 - least(p_hints, 10) then p_levels_no_hint := 10 - least(p_hints, 10); end if; -- each hint removes at least one level's no-hint bonus
  v_score := _quest_score(p_levels_no_hint, p_presents, p_hints, v_secs);
  update runs set finished_at = now(), status = 'completed', seconds = v_secs, hints = p_hints, presents = p_presents, levels_no_hint = p_levels_no_hint, score = v_score where runs.run_id = p_run_id;
  return query
    select v_score, v_secs, (select count(*) + 1 from runs o where o.status = 'completed' and o.run_id <> p_run_id and
      (o.score > v_score or (o.score = v_score and (o.hints < p_hints or (o.hints = p_hints and (o.seconds < v_secs or (o.seconds = v_secs and o.finished_at < now())))))));
end; $$;

create or replace function public.get_leaderboard(p_category text default 'champion', p_limit int default 50)
returns table (run_id uuid, display_name text, score int, seconds int, hints int, presents int, finished_at timestamptz)
language sql security definer set search_path = public, extensions stable as $$
  select r.run_id, r.display_name, r.score, r.seconds, r.hints, r.presents, r.finished_at
  from runs r where r.status = 'completed'
  order by
    case when p_category = 'fastest'  then r.seconds end asc,
    case when p_category = 'puzzle'   then r.hints end asc,
    case when p_category = 'puzzle'   then r.seconds end asc,
    case when p_category = 'treasure' then r.presents end desc,
    case when p_category = 'treasure' then r.seconds end asc,
    case when p_category = 'champion' then r.score end desc,
    case when p_category = 'champion' then r.hints end asc,
    case when p_category = 'champion' then r.seconds end asc,
    r.finished_at asc
  limit least(greatest(p_limit, 1), 100);
$$;

-- Players can remove their own entry with the run token (privacy control).
create or replace function public.delete_my_entry(p_run_id uuid, p_token text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  update runs set status = 'removed', display_name = 'removed'
  where run_id = p_run_id and run_token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
  return found;
end; $$;

revoke all on function public.start_run(text, text), public.save_progress(uuid, text, jsonb), public.load_progress(text, text), public.submit_run(uuid, text, int, int, int, int), public.get_leaderboard(text, int), public.delete_my_entry(uuid, text), public._quest_score(int, int, int, int) from public;
grant execute on function public.start_run(text, text), public.save_progress(uuid, text, jsonb), public.load_progress(text, text), public.submit_run(uuid, text, int, int, int, int), public.get_leaderboard(text, int), public.delete_my_entry(uuid, text) to anon;

-- ADMIN (run in the SQL editor as the project owner, never from the browser):
--   remove one entry:          update public.runs set status = 'removed' where run_id = '<uuid>';
--   delete abandoned runs:     delete from public.runs where status = 'started' and started_at < now() - interval '14 days';
--   unlock a name (wrong PINs): delete from public.pin_attempts where name_key = lower('<name>');
--   reset the whole board:     truncate public.runs;
