-- Hand-drawn keepsakes. A sketch is { "kind": "item"|"animal"|"plant", "strokes": [...] }
-- kept on the memory it stands for; it replaces the preset keepsake in the terrarium.
-- Existing row-level security ("members manage memories") already covers the column.
-- Safe to run more than once. Run it after 0004.

alter table public.memories add column if not exists sketch jsonb;

alter table public.memories drop constraint if exists memories_sketch_shape;
alter table public.memories
  add constraint memories_sketch_shape check (
    sketch is null or (
      jsonb_typeof(sketch) = 'object'
      and sketch ->> 'kind' in ('item', 'animal', 'plant')
      and jsonb_typeof(sketch -> 'strokes') = 'array'
      and jsonb_array_length(sketch -> 'strokes') between 1 and 40
      and length(sketch::text) <= 60000
    )
  );
