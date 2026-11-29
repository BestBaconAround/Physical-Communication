-- Reading People: progress table for account sync.
-- Run once in Supabase: SQL Editor > New query > paste all of this > Run.
-- Safe to run again: it only creates what is missing.

create table if not exists public.progress (
  user_id      uuid        not null references auth.users (id) on delete cascade,
  lesson_id    text        not null check (char_length(lesson_id) between 1 and 80),
  best_score   smallint    not null default 0 check (best_score between 0 and 100),
  completed_at timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

-- Where you are inside a lesson (added later; safe to run again).
alter table public.progress add column if not exists last_card    smallint not null default 0 check (last_card between 0 and 100);
alter table public.progress add column if not exists quiz_at      smallint not null default 0 check (quiz_at between 0 and 100);
alter table public.progress add column if not exists quiz_correct smallint not null default 0 check (quiz_correct between 0 and 100);

-- Row level security: each signed-in person can only see and change their own rows.
alter table public.progress enable row level security;

drop policy if exists "Read own progress"   on public.progress;
drop policy if exists "Insert own progress" on public.progress;
drop policy if exists "Update own progress" on public.progress;
drop policy if exists "Delete own progress" on public.progress;

create policy "Read own progress" on public.progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own progress" on public.progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own progress" on public.progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own progress" on public.progress
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Never lose progress when an older device syncs: keep the best score
-- and the first completion time.
create or replace function public.progress_keep_best()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Keep where you are in the lesson from the newest write, so an older device can't rewind you.
  if new.updated_at < old.updated_at then
    new.last_card    := old.last_card;
    new.quiz_at      := old.quiz_at;
    new.quiz_correct := old.quiz_correct;
  end if;
  new.best_score   := greatest(old.best_score, new.best_score);
  new.completed_at := least(coalesce(old.completed_at, new.completed_at), coalesce(new.completed_at, old.completed_at));
  new.updated_at   := greatest(old.updated_at, new.updated_at);
  return new;
end;
$$;

drop trigger if exists progress_keep_best on public.progress;
create trigger progress_keep_best
  before update on public.progress
  for each row execute function public.progress_keep_best();

grant select, insert, update, delete on public.progress to authenticated;

-- ---------------------------------------------------------------------------
-- Practice items: spaced-review schedule, mission notes and drill scores.
-- One row per item. Added with the Practice page; safe to run again.
-- ---------------------------------------------------------------------------

create table if not exists public.user_items (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('review', 'mission', 'drill')),
  item_id    text        not null check (char_length(item_id) between 1 and 120),
  data       jsonb       not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 4096),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);

alter table public.user_items enable row level security;

drop policy if exists "Read own items"   on public.user_items;
drop policy if exists "Insert own items" on public.user_items;
drop policy if exists "Update own items" on public.user_items;
drop policy if exists "Delete own items" on public.user_items;

create policy "Read own items" on public.user_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own items" on public.user_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own items" on public.user_items
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete own items" on public.user_items
  for delete to authenticated using ((select auth.uid()) = user_id);

-- The newest copy of each item wins, so an older device can't overwrite newer answers or notes.
create or replace function public.user_items_keep_newest()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.updated_at < old.updated_at then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists user_items_keep_newest on public.user_items;
create trigger user_items_keep_newest
  before update on public.user_items
  for each row execute function public.user_items_keep_newest();

grant select, insert, update, delete on public.user_items to authenticated;
