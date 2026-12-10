-- Let a collection item point at one of your memories.
-- Deleting the memory just unlinks the item. Safe to run more than once. Run it after 0008.

alter table public.collection_items
  add column if not exists memory_id uuid references public.memories (id) on delete set null;

create index if not exists collection_items_memory on public.collection_items (memory_id);

-- An item can only link to a memory (and sit in a collection) from its own world.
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
  if new.memory_id is not null and not exists (
    select 1 from public.memories m
     where m.id = new.memory_id and m.world_id = new.world_id
  ) then
    raise exception 'memory is not in this world';
  end if;
  return new;
end;
$$;

drop trigger if exists collection_items_same_world on public.collection_items;
create trigger collection_items_same_world
  before insert or update of collection_id, world_id, memory_id on public.collection_items
  for each row execute function public.check_item_world();
