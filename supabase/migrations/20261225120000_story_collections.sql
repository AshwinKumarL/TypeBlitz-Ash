-- Independent checkpoints for the three additional Endless stories.
-- The original Meridian checkpoint remains in story_progress.
create table if not exists public.story_collection_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  story_id text not null check (story_id in ('ember', 'neon', 'whiteout')),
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
  if p_user_id is null or p_story_id is null or p_story_id not in ('ember', 'neon', 'whiteout')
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
