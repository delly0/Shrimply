-- Display names: each person in a world can choose what to be called.
-- Safe to run more than once. Run it after 0001_init.sql.

alter table public.world_members
  add column if not exists display_name text
  check (display_name is null or char_length(display_name) between 1 and 30);

-- People can change their own name, and nothing else about their membership
-- (they must not be able to move themselves into another world).
revoke update on public.world_members from anon, authenticated;
grant update (display_name) on public.world_members to authenticated;

drop policy if exists "members set their own name" on public.world_members;
create policy "members set their own name" on public.world_members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- So a name change shows up for your partner straight away.
do $$
begin
  alter publication supabase_realtime add table public.world_members;
exception when duplicate_object then null;
end $$;
