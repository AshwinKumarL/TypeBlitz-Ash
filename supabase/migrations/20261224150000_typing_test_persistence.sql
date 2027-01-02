-- Add typing-test persistence to existing TypeBlitz installations.
alter table public.profiles
 add column if not exists updated_at timestamptz not null default now(),
 add column if not exists typing_tests integer not null default 0,
 add column if not exists best_accuracy numeric(5,2) not null default 0;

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

alter table public.typing_test_results enable row level security;
revoke all on public.typing_test_results from public, anon, authenticated;
grant select, insert on public.typing_test_results to service_role;
grant select, update on public.profiles to service_role;
do $$ begin
 if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'typing_test_results' and policyname = 'Users can read their own typing test results') then
 create policy "Users can read their own typing test results" on public.typing_test_results for select to authenticated using ((select auth.uid()) = user_id);
 end if;
end $$;
grant select on public.typing_test_results to authenticated;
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

revoke all on function public.record_typing_test_result(uuid, integer, numeric, numeric, numeric, integer) from public, anon, authenticated;
grant execute on function public.record_typing_test_result(uuid, integer, numeric, numeric, numeric, integer) to service_role;
