-- TypeBlitz / Type To Drive database schema.
-- This script is idempotent and preserves existing profiles and race results.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Racer' check (char_length(display_name) between 2 and 18),
  races integer not null default 0 check (races >= 0),
  wins integer not null default 0 check (wins >= 0),
  best_wpm integer not null default 0 check (best_wpm >= 0),
  typing_tests integer not null default 0 check (typing_tests >= 0),
  best_accuracy numeric(5,2) not null default 0 check (best_accuracy between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists typing_tests integer not null default 0,
  add column if not exists best_accuracy numeric(5,2) not null default 0;

-- Older deployments duplicated email on profiles. Preserve stored values but
-- permit Auth-triggered profile creation without copying email into this table.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'email'
  ) then
    alter table public.profiles alter column email drop not null;
  end if;
end;
$$;

create table if not exists public.race_results (
  id bigint generated always as identity primary key,
  race_id uuid not null default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null default 'ONLINE' check (mode = 'ONLINE'),
  rank integer not null check (rank between 1 and 4),
  wpm integer not null default 0 check (wpm between 0 and 1000),
  accuracy numeric(5,2) not null default 100 check (accuracy between 0 and 100),
  finish_time_sec numeric(8,2),
  map_id text,
  car_id text,
  created_at timestamptz not null default now()
);

alter table public.race_results
  add column if not exists race_id uuid not null default gen_random_uuid();

create index if not exists race_results_user_created_idx
  on public.race_results (user_id, created_at desc);
create unique index if not exists race_results_user_race_uidx
  on public.race_results (user_id, race_id);

create table if not exists public.typing_test_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  duration_sec integer not null check (duration_sec in (10, 30, 60, 120, 300)),
  average_wpm numeric(6,1) not null check (average_wpm between 0 and 500),
  peak_wpm numeric(6,1) not null check (peak_wpm between 0 and 500),
  accuracy numeric(5,2) not null check (accuracy between 0 and 100),
  words_typed integer not null check (words_typed between 0 and 10000),
  created_at timestamptz not null default now()
);

create index if not exists typing_test_results_user_created_idx
  on public.typing_test_results (user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.race_results enable row level security;
alter table public.typing_test_results enable row level security;

revoke all on public.profiles from public, anon, authenticated;
revoke all on public.race_results from public, anon, authenticated;
revoke all on public.typing_test_results from public, anon, authenticated;

grant select (id, display_name, races, wins, best_wpm, typing_tests, best_accuracy, created_at, updated_at)
  on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant select on public.race_results to authenticated;
grant select on public.typing_test_results to authenticated;

-- Remove legacy permissive/user-insert policies because emails and career
-- totals are private and signup is handled by the trusted Auth trigger.
drop policy if exists "Public profiles are readable by everyone" on public.profiles;
drop policy if exists "Users can insert their own profile" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'Users can read their own profile') then
    execute $policy$
      create policy "Users can read their own profile"
      on public.profiles for select to authenticated
      using ((select auth.uid()) = id)
    $policy$;
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'Users can update their own display name') then
    execute $policy$
      create policy "Users can update their own display name"
      on public.profiles for update to authenticated
      using ((select auth.uid()) = id)
      with check ((select auth.uid()) = id)
    $policy$;
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'race_results' and policyname = 'Users can read their own race results') then
    execute $policy$
      create policy "Users can read their own race results"
      on public.race_results for select to authenticated
      using ((select auth.uid()) = user_id)
    $policy$;
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'typing_test_results' and policyname = 'Users can read their own typing test results') then
    execute $policy$
      create policy "Users can read their own typing test results"
      on public.typing_test_results for select to authenticated
      using ((select auth.uid()) = user_id)
    $policy$;
  end if;
end;
$$;

-- Remove the incoming schema's direct client-insert policy. The server RPC is
-- the only supported writer so users cannot submit fabricated career totals.
drop policy if exists "Users can insert their own typing test results" on public.typing_test_results;

-- Create a minimal profile when an Auth user is registered. Do not copy email.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    case
      when char_length(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', ''))) >= 2
        then left(btrim(new.raw_user_meta_data ->> 'display_name'), 18)
      else 'Racer'
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, display_name)
select
  u.id,
  case
    when char_length(btrim(coalesce(u.raw_user_meta_data ->> 'display_name', ''))) >= 2
      then left(btrim(u.raw_user_meta_data ->> 'display_name'), 18)
    else 'Racer'
  end
from auth.users as u
on conflict (id) do nothing;

-- Record authenticated multiplayer race results exactly once per user and race.
-- Keep the existing return signature so installations can replace this function
-- without dropping it or disrupting callers while best_accuracy is maintained.
create or replace function public.record_race_result(
  p_user_id uuid,
  p_race_id uuid,
  p_rank integer,
  p_wpm integer,
  p_accuracy numeric,
  p_finish_time_sec numeric,
  p_map_id text,
  p_car_id text
)
returns table (races integer, wins integer, best_wpm integer)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_user_id is null or p_race_id is null or p_rank is null or p_rank < 1 or p_rank > 4
     or p_wpm is null or p_wpm < 0 or p_wpm > 1000
     or p_accuracy is null or p_accuracy < 0 or p_accuracy > 100
     or (p_finish_time_sec is not null and p_finish_time_sec < 0) then
    raise exception 'Invalid race result';
  end if;

  perform 1 from public.profiles as profile where profile.id = p_user_id;
  if not found then
    raise exception 'Profile not found';
  end if;

  insert into public.race_results (
    user_id, race_id, rank, wpm, accuracy, finish_time_sec, map_id, car_id
  ) values (
    p_user_id, p_race_id, p_rank, p_wpm, p_accuracy, p_finish_time_sec, p_map_id, p_car_id
  ) on conflict (user_id, race_id) do nothing;

  if found then
    update public.profiles as profile
    set races = profile.races + 1,
      wins = profile.wins + case when p_rank = 1 then 1 else 0 end,
      best_wpm = greatest(profile.best_wpm, p_wpm),
      best_accuracy = greatest(profile.best_accuracy, p_accuracy),
      updated_at = now()
    where profile.id = p_user_id;
  end if;

  return query
  select profile.races, profile.wins, profile.best_wpm
  from public.profiles as profile
  where profile.id = p_user_id;
end;
$$;

-- Persist a timed test and aggregate its stats in one transaction.
create or replace function public.record_typing_test_result(
  p_user_id uuid,
  p_duration_sec integer,
  p_average_wpm numeric,
  p_peak_wpm numeric,
  p_accuracy numeric,
  p_words_typed integer
)
returns table (races integer, wins integer, best_wpm integer, typing_tests integer, best_accuracy numeric)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_user_id is null
     or p_duration_sec not in (10, 30, 60, 120, 300)
     or p_average_wpm is null or p_average_wpm < 0 or p_average_wpm > 500
     or p_peak_wpm is null or p_peak_wpm < 0 or p_peak_wpm > 500
     or p_accuracy is null or p_accuracy < 0 or p_accuracy > 100
     or p_words_typed is null or p_words_typed < 0 or p_words_typed > 10000 then
    raise exception 'Invalid typing test result';
  end if;

  insert into public.typing_test_results (
    user_id, duration_sec, average_wpm, peak_wpm, accuracy, words_typed
  ) values (
    p_user_id, p_duration_sec, p_average_wpm, p_peak_wpm, p_accuracy, p_words_typed
  );

  update public.profiles as profile
  set typing_tests = profile.typing_tests + 1,
    best_wpm = greatest(profile.best_wpm, round(p_peak_wpm)::integer),
    best_accuracy = greatest(profile.best_accuracy, p_accuracy),
    updated_at = now()
  where profile.id = p_user_id;

  if not found then
    raise exception 'Profile not found';
  end if;

  return query
  select profile.races, profile.wins, profile.best_wpm,
    profile.typing_tests, profile.best_accuracy
  from public.profiles as profile
  where profile.id = p_user_id;
end;
$$;

revoke all on function public.record_race_result(uuid, uuid, integer, integer, numeric, numeric, text, text)
  from public, anon, authenticated;
grant execute on function public.record_race_result(uuid, uuid, integer, integer, numeric, numeric, text, text)
  to service_role;
revoke all on function public.record_typing_test_result(uuid, integer, numeric, numeric, numeric, integer)
  from public, anon, authenticated;
grant execute on function public.record_typing_test_result(uuid, integer, numeric, numeric, numeric, integer)
  to service_role;

grant usage, select on sequence public.race_results_id_seq to service_role;
revoke all on sequence public.race_results_id_seq from public, anon, authenticated;
grant select, insert on public.race_results to service_role;
grant select, insert on public.typing_test_results to service_role;
grant select, update on public.profiles to service_role;


-- Apply this additive migration before enabling cloud story saves in production.
create table if not exists public.story_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  checkpoint jsonb not null,
  revision integer not null check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.story_progress enable row level security;
revoke all on public.story_progress from anon, authenticated;
grant select, insert, update on public.story_progress to service_role;

create or replace function public.save_story_checkpoint(p_user_id uuid, p_checkpoint jsonb, p_revision integer)
returns integer language plpgsql security invoker set search_path = '' as $$
declare next_revision integer;
begin
  if p_user_id is null or p_revision < 0 or p_checkpoint is null then
    raise exception 'Invalid checkpoint';
  end if;
  if p_revision = 0 then
    insert into public.story_progress(user_id, checkpoint, revision)
      values (p_user_id, p_checkpoint, 1)
      on conflict (user_id) do nothing returning revision into next_revision;
  else
    update public.story_progress set checkpoint = p_checkpoint, revision = revision + 1, updated_at = now()
      where user_id = p_user_id and revision = p_revision returning revision into next_revision;
  end if;
  return next_revision;
end;
$$;
revoke all on function public.save_story_checkpoint(uuid,jsonb,integer) from public, anon, authenticated;
grant execute on function public.save_story_checkpoint(uuid,jsonb,integer) to service_role;

create table if not exists public.story_ranked_scores (
  id uuid primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  chars integer not null check (chars between 1 and 1680),
  wpm numeric not null check (wpm between 0 and 336),
  created_at timestamptz not null default now()
);
alter table public.story_ranked_scores enable row level security;
revoke all on public.story_ranked_scores from anon, authenticated;
grant select, insert on public.story_ranked_scores to service_role;
create index if not exists story_ranked_scores_wpm_idx on public.story_ranked_scores(wpm desc);

-- Independent checkpoints for the three additional Endless stories.
-- The original Meridian checkpoint remains in story_progress.
create table if not exists public.story_collection_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  story_id text not null check (story_id in ('ember', 'neon', 'whiteout', 'castle')),
  checkpoint jsonb not null,
  revision integer not null check (revision > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, story_id)
);
alter table public.story_collection_progress enable row level security;
revoke all on public.story_collection_progress from anon, authenticated;
grant select, insert, update on public.story_collection_progress to service_role;

create or replace function public.save_story_collection_checkpoint(
  p_user_id uuid, p_story_id text, p_checkpoint jsonb, p_revision integer
) returns integer language plpgsql security invoker set search_path = '' as $$
declare next_revision integer;
begin
  if p_user_id is null or p_story_id is null or p_story_id not in ('ember', 'neon', 'whiteout', 'castle')
     or p_checkpoint is null or p_revision is null or p_revision < 0 then
    raise exception 'Invalid checkpoint';
  end if;
  if p_revision = 0 then
    insert into public.story_collection_progress(user_id, story_id, checkpoint, revision)
      values (p_user_id, p_story_id, p_checkpoint, 1)
      on conflict (user_id, story_id) do nothing returning revision into next_revision;
  else
    update public.story_collection_progress
      set checkpoint = p_checkpoint, revision = revision + 1, updated_at = now()
      where user_id = p_user_id and story_id = p_story_id and revision = p_revision
      returning revision into next_revision;
  end if;
  return next_revision;
end;
$$;
revoke all on function public.save_story_collection_checkpoint(uuid,text,jsonb,integer) from public, anon, authenticated;
grant execute on function public.save_story_collection_checkpoint(uuid,text,jsonb,integer) to service_role;
