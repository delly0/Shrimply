-- Where each memory's keepsake sits in the terrarium, chosen by either of you.
-- Both columns null means "let the app place it". The existing row-level security
-- ("members manage memories") already covers these columns. Safe to run twice.
alter table public.memories
  add column if not exists terrarium_x smallint check (terrarium_x between 0 and 100),
  add column if not exists terrarium_y smallint check (terrarium_y between 0 and 100);

alter table public.memories drop constraint if exists memories_terrarium_pair;
alter table public.memories
  add constraint memories_terrarium_pair check ((terrarium_x is null) = (terrarium_y is null));
