-- Three lists of ideas: date ideas, things to watch together, and places.
-- Each idea belongs to one list, and its category has to suit that list.
-- Everything you've added so far stays where it was, as a date idea.
-- Row-level security already covers the new column. Safe to run more than once. Run it after 0005.

alter table public.adventures
  add column if not exists list text not null default 'date'
  check (list in ('date', 'watch', 'place'));

-- Watching and places need categories the first version didn't have.
alter table public.adventures drop constraint if exists adventures_category_check;
alter table public.adventures drop constraint if exists adventures_list_category;
alter table public.adventures
  add constraint adventures_list_category check (
    case list
      when 'date'  then category in ('food', 'outdoors', 'day-trip', 'creative', 'home', 'other')
      when 'watch' then category in ('film', 'series', 'documentary', 'anime', 'other')
      when 'place' then category in ('food', 'outdoors', 'day-trip', 'culture', 'other')
    end
  );
