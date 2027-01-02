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
