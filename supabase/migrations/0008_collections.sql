-- Collections: groups of things you gather together, like favourite cafes or songs.
-- Both people in a world can add to and tidy any collection.
-- Safe to run more than once. Run it after 0007.

create table if not exists public.collections (
  id          uuid primary key default gen_random_uuid(),
  world_id    uuid not null references public.worlds (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  description text not null default '' check (char_length(description) <= 140),
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) default auth.uid()
);

create table if not exists public.collection_items (
  id            uuid primary key default gen_random_uuid(),
  world_id      uuid not null references public.worlds (id) on delete cascade,
  collection_id uuid not null references public.collections (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 80),
  note          text not null default '' check (char_length(note) <= 200),
  added_by      uuid references auth.users (id) default auth.uid(),
  created_at    timestamptz not null default now()
);

create index if not exists collection_items_collection on public.collection_items (collection_id, created_at);

-- An item must sit in a collection of its own world.
create or replace function public.check_item_world()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1 from public.collections c
     where c.id = new.collection_id and c.world_id = new.world_id
  ) then
    raise exception 'collection is not in this world';
  end if;
  return new;
end;
$$;

drop trigger if exists collection_items_same_world on public.collection_items;
create trigger collection_items_same_world
  before insert or update of collection_id, world_id on public.collection_items
  for each row execute function public.check_item_world();

alter table public.collections enable row level security;
alter table public.collection_items enable row level security;

drop policy if exists "members manage collections" on public.collections;
create policy "members manage collections" on public.collections
  for all to authenticated
  using (public.is_member(world_id)) with check (public.is_member(world_id));

drop policy if exists "members manage collection items" on public.collection_items;
create policy "members manage collection items" on public.collection_items
  for all to authenticated
  using (public.is_member(world_id)) with check (public.is_member(world_id));

do $$
begin
  alter publication supabase_realtime add table public.collections;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.collection_items;
exception when duplicate_object then null;
end $$;
