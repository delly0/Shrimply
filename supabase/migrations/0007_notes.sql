-- Little Notes: short messages tucked away for each other.
-- Anyone in the world can read them; only the author writes or deletes their own.
-- The other person marks a note opened through open_note(), the only way to change a row.
-- Safe to run more than once. Run it after 0006.

create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  world_id   uuid not null references public.worlds (id) on delete cascade,
  author_id  uuid not null references auth.users (id) on delete cascade default auth.uid(),
  body       text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now(),
  opened_at  timestamptz
);

create index if not exists notes_world_created on public.notes (world_id, created_at desc);

alter table public.notes enable row level security;

drop policy if exists "members read notes" on public.notes;
create policy "members read notes" on public.notes
  for select to authenticated using (public.is_member(world_id));

drop policy if exists "members write their own notes" on public.notes;
create policy "members write their own notes" on public.notes
  for insert to authenticated
  with check (public.is_member(world_id) and author_id = auth.uid());

drop policy if exists "authors delete their notes" on public.notes;
create policy "authors delete their notes" on public.notes
  for delete to authenticated
  using (public.is_member(world_id) and author_id = auth.uid());
-- No update policy: rows never change, except opened_at via the function below.

create or replace function public.open_note(note_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.notes n
     set opened_at = now()
   where n.id = note_id
     and n.opened_at is null
     and n.author_id <> auth.uid()
     and public.is_member(n.world_id);
$$;

revoke all on function public.open_note(uuid) from public;
grant execute on function public.open_note(uuid) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.notes;
exception when duplicate_object then null;
end $$;
