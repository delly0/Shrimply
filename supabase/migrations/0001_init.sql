-- Shrimply: a private shared world for two people.
-- Paste this whole file into the Supabase SQL editor and run it once.

-- ───────────────────────────── worlds and members ─────────────────────────────

create table public.worlds (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Our World',
  invite_code text not null unique default substr(md5(random()::text || clock_timestamp()::text), 1, 8),
  created_by  uuid references auth.users (id) default auth.uid(),
  created_at  timestamptz not null default now()
);

create table public.world_members (
  world_id  uuid not null references public.worlds (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade default auth.uid(),
  joined_at timestamptz not null default now(),
  primary key (world_id, user_id),
  -- One person belongs to one world.
  unique (user_id)
);

-- Used by every policy. SECURITY DEFINER so the policies on world_members don't recurse.
create function public.is_member(w uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.world_members m where m.world_id = w and m.user_id = auth.uid()
  );
$$;

alter table public.worlds enable row level security;
alter table public.world_members enable row level security;

create policy "members read their world" on public.worlds
  for select to authenticated using (public.is_member(id));
create policy "members rename their world" on public.worlds
  for update to authenticated using (public.is_member(id)) with check (public.is_member(id));

create policy "members read their world's members" on public.world_members
  for select to authenticated using (public.is_member(world_id));
-- No insert/update/delete policies: joining and creating go through the functions below.

-- Create a world and become its first member.
create function public.create_world(world_name text default 'Our World')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if exists (select 1 from public.world_members where user_id = auth.uid()) then
    raise exception 'You already belong to a world' using errcode = 'P0001';
  end if;
  insert into public.worlds (name, created_by)
    values (coalesce(nullif(trim(world_name), ''), 'Our World'), auth.uid())
    returning id into new_id;
  insert into public.world_members (world_id, user_id) values (new_id, auth.uid());
  return new_id;
end;
$$;

-- Join your partner's world with its invite code. A world holds at most two people.
create function public.join_world(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.worlds;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  if exists (select 1 from public.world_members where user_id = auth.uid()) then
    raise exception 'You already belong to a world' using errcode = 'P0001';
  end if;
  select * into target from public.worlds where invite_code = lower(trim(code));
  if not found then
    raise exception 'That invite code doesn''t match a world' using errcode = 'P0002';
  end if;
  if (select count(*) from public.world_members where world_id = target.id) >= 2 then
    raise exception 'That world is already full' using errcode = 'P0003';
  end if;
  insert into public.world_members (world_id, user_id) values (target.id, auth.uid());
  return target.id;
end;
$$;

revoke all on function public.create_world(text) from public, anon;
revoke all on function public.join_world(text) from public, anon;
grant execute on function public.create_world(text) to authenticated;
grant execute on function public.join_world(text) to authenticated;
grant execute on function public.is_member(uuid) to authenticated;

-- ───────────────────────────── the world's content ─────────────────────────────

create table public.adventures (
  id             uuid primary key default gen_random_uuid(),
  world_id       uuid not null references public.worlds (id) on delete cascade,
  title          text not null check (char_length(title) between 1 and 80),
  description    text not null default '' check (char_length(description) <= 500),
  category       text not null default 'other'
                 check (category in ('food','outdoors','day-trip','creative','home','other')),
  status         text not null default 'wishlist' check (status in ('wishlist','planned','completed')),
  location       text not null default '' check (char_length(location) <= 80),
  link           text not null default '' check (char_length(link) <= 300),
  proposed_date  date,
  notes          text not null default '' check (char_length(notes) <= 1000),
  completed_date date,
  created_at     timestamptz not null default now(),
  created_by     uuid references auth.users (id) default auth.uid()
);

create table public.albums (
  id          uuid primary key default gen_random_uuid(),
  world_id    uuid not null references public.worlds (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  description text not null default '' check (char_length(description) <= 160),
  created_at  timestamptz not null default now(),
  unique (world_id, name)
);

create table public.memories (
  id           uuid primary key default gen_random_uuid(),
  world_id     uuid not null references public.worlds (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 80),
  caption      text not null default '' check (char_length(caption) <= 140),
  body         text not null default '' check (char_length(body) <= 4000),
  date         date not null,
  location     text not null default '' check (char_length(location) <= 80),
  tags         text[] not null default '{}' check (cardinality(tags) <= 8),
  album_id     uuid references public.albums (id) on delete set null,
  adventure_id uuid references public.adventures (id) on delete set null,
  -- Paths inside the private "photos" bucket: <world_id>/<memory_id>/<file>
  photo_paths  text[] not null default '{}' check (cardinality(photo_paths) <= 4),
  art          text check (art in ('fern','shell','mug','moon','jar','leaf','pot','sun')),
  keepsake     text check (keepsake in ('fern','moss','stone','driftwood','waterplant','mushroom','pebbles','lantern')),
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) default auth.uid()
);

create index on public.adventures (world_id);
create index on public.albums (world_id);
create index on public.memories (world_id, date desc);

alter table public.adventures enable row level security;
alter table public.albums enable row level security;
alter table public.memories enable row level security;

create policy "members manage adventures" on public.adventures
  for all to authenticated using (public.is_member(world_id)) with check (public.is_member(world_id));
create policy "members manage albums" on public.albums
  for all to authenticated using (public.is_member(world_id)) with check (public.is_member(world_id));
create policy "members manage memories" on public.memories
  for all to authenticated using (public.is_member(world_id)) with check (public.is_member(world_id));

-- ───────────────────────────── photos (private storage) ─────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- The first folder of every photo path is the world's id.
create policy "members read their photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "members add photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "members replace photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "members remove photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));

-- ───────────────────────────── live updates between the two of you ─────────────────────────────

do $$
begin
  alter publication supabase_realtime add table public.adventures, public.albums, public.memories;
exception when duplicate_object then null;
end $$;
