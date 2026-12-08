-- Terrariums on a shelf: one tank is open while you fill it; you close it when it feels
-- full, and a new one starts. Each tank remembers the colour of each of your shrimp.
-- Safe to run more than once. Run it after 0003.

create table if not exists public.terrariums (
  id            uuid primary key default gen_random_uuid(),
  world_id      uuid not null references public.worlds (id) on delete cascade,
  name          text check (name is null or char_length(name) between 1 and 40),
  -- { "<user id>": "coral" | "amber" | ... }: each person's own shrimp colour in this tank.
  shrimp_colors jsonb not null default '{}' check (jsonb_typeof(shrimp_colors) = 'object'),
  started_at    timestamptz not null default now(),
  closed_at     timestamptz,
  unique (world_id, id)
);

-- At most one open tank per world.
create unique index if not exists terrariums_one_open
  on public.terrariums (world_id) where closed_at is null;

alter table public.terrariums enable row level security;

drop policy if exists "members read terrariums" on public.terrariums;
create policy "members read terrariums" on public.terrariums
  for select to authenticated using (public.is_member(world_id));

-- Colours can be changed while a tank is open. Names and closing go through close_terrarium.
drop policy if exists "members choose shrimp colours" on public.terrariums;
create policy "members choose shrimp colours" on public.terrariums
  for update to authenticated
  using (public.is_member(world_id) and closed_at is null)
  with check (public.is_member(world_id) and closed_at is null);
revoke update on public.terrariums from anon, authenticated;
grant update (shrimp_colors) on public.terrariums to authenticated;

-- The open tank of a world (made if there isn't one). Null for people outside the world.
create or replace function public.current_terrarium(w uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  found_id uuid;
begin
  if not public.is_member(w) then
    return null;
  end if;
  select id into found_id from public.terrariums where world_id = w and closed_at is null;
  if found_id is null then
    insert into public.terrariums (world_id) values (w)
      on conflict do nothing
      returning id into found_id;
    if found_id is null then
      select id into found_id from public.terrariums where world_id = w and closed_at is null;
    end if;
  end if;
  return found_id;
end;
$$;

-- Close the open tank, optionally naming it, and start a new one with the same shrimp.
create or replace function public.close_terrarium(w uuid, tank_name text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  closing public.terrariums;
begin
  if not public.is_member(w) then
    raise exception 'Not your world' using errcode = '42501';
  end if;
  perform public.current_terrarium(w);
  update public.terrariums
     set closed_at = now(), name = nullif(trim(tank_name), '')
   where world_id = w and closed_at is null
   returning * into closing;
  insert into public.terrariums (world_id, shrimp_colors) values (w, closing.shrimp_colors);
  return closing.id;
end;
$$;

revoke all on function public.current_terrarium(uuid) from public, anon;
revoke all on function public.close_terrarium(uuid, text) from public, anon;
grant execute on function public.current_terrarium(uuid) to authenticated;
grant execute on function public.close_terrarium(uuid, text) to authenticated;

-- Memories belong to a tank. It must be one of the same world's.
alter table public.memories add column if not exists terrarium_id uuid;
alter table public.memories drop constraint if exists memories_terrarium_fk;
alter table public.memories
  add constraint memories_terrarium_fk
  foreign key (world_id, terrarium_id) references public.terrariums (world_id, id);
create index if not exists memories_terrarium_idx on public.memories (terrarium_id);

-- A new memory goes into the open tank unless told otherwise.
create or replace function public.memory_into_open_terrarium()
returns trigger
language plpgsql
as $$
begin
  if new.terrarium_id is null then
    new.terrarium_id := public.current_terrarium(new.world_id);
  end if;
  return new;
end;
$$;
drop trigger if exists memory_into_open_terrarium on public.memories;
create trigger memory_into_open_terrarium
  before insert on public.memories
  for each row execute function public.memory_into_open_terrarium();

-- Everything kept so far goes into one first tank per world.
insert into public.terrariums (world_id, started_at)
select w.id, w.created_at from public.worlds w
where not exists (select 1 from public.terrariums t where t.world_id = w.id and t.closed_at is null);

update public.memories m
   set terrarium_id = (select t.id from public.terrariums t where t.world_id = m.world_id and t.closed_at is null)
 where m.terrarium_id is null;

do $$
begin
  alter publication supabase_realtime add table public.terrariums;
exception when duplicate_object then null;
end $$;
