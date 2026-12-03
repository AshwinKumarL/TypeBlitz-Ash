-- TypeBlitz / Type To Drive Supabase backend.
-- Apply through the Supabase migration workflow. Keep this file in sync with production.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Racer' check (char_length(display_name) between 2 and 18),
  races integer not null default 0 check (races >= 0),
  wins integer not null default 0 check (wins >= 0 and wins <= races),
  best_wpm integer not null default 0 check (best_wpm >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists updated_at timestamptz not null default now();
-- Older installs stored email on profiles. Keep existing values privately while
-- allowing the auth trigger to create new profiles without duplicating email.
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
  mode text not null default 'ONLINE' check (mode in ('ONLINE')),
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

alter table public.profiles enable row level security;
alter table public.race_results enable row level security;

revoke all on public.profiles from anon, authenticated;
revoke all on public.profiles from public;
grant select (id, display_name, races, wins, best_wpm, created_at, updated_at)
  on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
revoke all on public.race_results from anon, authenticated;
revoke all on public.race_results from public;
grant select on public.race_results to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
drop policy if exists "Public profiles are readable by everyone" on public.profiles;
drop policy if exists "Users can insert their own profile" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update their own display name" on public.profiles;
create policy "Users can update their own display name"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can read their own race results" on public.race_results;
create policy "Users can read their own race results"
  on public.race_results for select to authenticated
  using ((select auth.uid()) = user_id);

-- Create a minimal profile when an Auth user is registered. The profile does not
-- duplicate email addresses, and clients cannot choose or modify career totals.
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

-- Called only by the trusted Node server using the service-role client. The
-- function is SECURITY INVOKER; service_role bypasses RLS. A single SQL
-- transaction records the finish and updates aggregate stats without lost writes.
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
      updated_at = now()
    where profile.id = p_user_id;
  end if;

  return query
  select profile.races, profile.wins, profile.best_wpm
  from public.profiles as profile
  where profile.id = p_user_id;
end;
$$;

revoke all on function public.record_race_result(uuid, uuid, integer, integer, numeric, numeric, text, text)
  from public, anon, authenticated;
grant execute on function public.record_race_result(uuid, uuid, integer, integer, numeric, numeric, text, text)
  to service_role;

grant usage, select on sequence public.race_results_id_seq to service_role;
revoke all on sequence public.race_results_id_seq from public, anon, authenticated;
grant select, insert on public.race_results to service_role;
grant select, update on public.profiles to service_role;
