-- Run this in your Supabase SQL Editor to set up player profiles & typing stats

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text not null,
  races integer not null default 0,
  wins integer not null default 0,
  best_wpm integer not null default 0,
  typing_tests integer not null default 0,
  best_accuracy numeric(5,2) not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists typing_tests integer not null default 0,
  add column if not exists best_accuracy numeric(5,2) not null default 0;

create table if not exists public.typing_test_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  duration_sec integer not null check (duration_sec in (10, 30, 60, 120, 300)),
  average_wpm numeric(6,1) not null check (average_wpm >= 0),
  peak_wpm numeric(6,1) not null check (peak_wpm >= 0),
  accuracy numeric(5,2) not null check (accuracy between 0 and 100),
  words_typed integer not null check (words_typed >= 0),
  created_at timestamptz not null default now()
);

create index if not exists typing_test_results_user_created_idx
  on public.typing_test_results (user_id, created_at desc);

alter table public.typing_test_results enable row level security;

create policy "Users can read their own typing test results"
  on public.typing_test_results for select
  using (auth.uid() = user_id);

create policy "Users can insert their own typing test results"
  on public.typing_test_results for insert
  with check (auth.uid() = user_id);

alter table public.profiles enable row level security;

create policy "Public profiles are readable by everyone"
  on public.profiles for select
  using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);
