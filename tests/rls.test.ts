import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";

/**
 * Runs the real migration against an embedded Postgres, with just enough of Supabase's
 * `auth` and `storage` schemas stubbed in. This checks that the SQL is valid and that the
 * row-level security really keeps each world private.
 */

const PRELUDE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema public, auth to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
  $$;
  create publication supabase_realtime;
`;

const ALICE = "00000000-0000-0000-0000-00000000000a";
const BEN = "00000000-0000-0000-0000-00000000000b";
const CARA = "00000000-0000-0000-0000-00000000000c";

let db: PGlite;

/** Runs SQL as a signed-in user (or as anon when `user` is null). */
async function as<T = Record<string, unknown>>(
  user: string | null,
  sql: string,
  params: unknown[] = [],
) {
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? ""]);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role");
  }
}

const createWorld = async (user: string) =>
  (await as<{ create_world: string }>(user, "select create_world('Ours')"))[0].create_world;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(PRELUDE);
  for (const file of [
    "0001_init.sql",
    "0002_display_names.sql",
    "0003_keepsake_placement.sql",
    "0004_terrariums.sql",
    "0007_notes.sql",
    "0008_collections.sql",
    "0009_collection_memory_links.sql",
  ]) {
    await db.exec(readFileSync(join(__dirname, "../supabase/migrations", file), "utf8"));
  }
  for (const id of [ALICE, BEN, CARA])
    await db.query("insert into auth.users (id) values ($1)", [id]);
});

describe("worlds and invites", () => {
  let world: string;
  let code: string;

  it("lets someone create a world and become its member", async () => {
    world = await createWorld(ALICE);
    const rows = await as<{ id: string; invite_code: string }>(
      ALICE,
      "select id, invite_code from worlds",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(world);
    code = rows[0].invite_code;
    expect(code).toMatch(/^[0-9a-f]{8}$/);
  });

  it("won't create a second world for the same person", async () => {
    await expect(as(ALICE, "select create_world('Another')")).rejects.toThrow(/already belong/);
  });

  it("hides the world from people who aren't in it", async () => {
    expect(await as(BEN, "select * from worlds")).toHaveLength(0);
    expect(await as(BEN, "select * from world_members")).toHaveLength(0);
  });

  it("rejects a wrong code, then accepts the right one (any case, with spaces)", async () => {
    await expect(as(BEN, "select join_world('nope1234')")).rejects.toThrow(/doesn't match/);
    await as(BEN, "select join_world($1)", [`  ${code.toUpperCase()} `]);
    expect(await as(BEN, "select * from worlds")).toHaveLength(1);
    expect(await as(ALICE, "select * from world_members")).toHaveLength(2);
  });

  it("keeps the world to two people", async () => {
    await expect(as(CARA, "select join_world($1)", [code])).rejects.toThrow(/already full/);
  });

  it("needs a signed-in user", async () => {
    await expect(as(null, "select create_world('x')")).rejects.toThrow();
    // Signed-out visitors can query, but no policy lets them see a single row.
    expect(await as(null, "select * from worlds")).toHaveLength(0);
    expect(await as(null, "select * from memories")).toHaveLength(0);
    await expect(
      as(null, "insert into albums (world_id, name) values (gen_random_uuid(), 'x')"),
    ).rejects.toThrow();
  });
});

describe("a world's content stays private to its two people", () => {
  let world: string;
  let carasWorld: string;
  let adventure: string;
  let album: string;

  beforeAll(async () => {
    world = (await as<{ world_id: string }>(ALICE, "select world_id from world_members"))[0]
      .world_id;
    carasWorld = await createWorld(CARA);
  });

  it("lets members add and see adventures, albums and memories", async () => {
    adventure = (
      await as<{ id: string }>(
        ALICE,
        "insert into adventures (world_id, title, status, completed_date) values ($1, 'Picnic', 'completed', '2026-12-01') returning id",
        [world],
      )
    )[0].id;
    album = (
      await as<{ id: string }>(
        ALICE,
        "insert into albums (world_id, name) values ($1, 'Trips') returning id",
        [world],
      )
    )[0].id;
    await as(
      ALICE,
      "insert into memories (world_id, title, date, album_id, adventure_id, tags, art) values ($1, 'By the river', '2026-12-01', $2, $3, '{picnic}', 'leaf')",
      [world, album, adventure],
    );
    for (const user of [ALICE, BEN]) {
      expect(await as(user, "select * from memories")).toHaveLength(1);
      expect(await as(user, "select * from adventures")).toHaveLength(1);
    }
  });

  it("hides everything from someone in another world", async () => {
    expect(await as(CARA, "select * from memories")).toHaveLength(0);
    expect(await as(CARA, "select * from adventures")).toHaveLength(0);
    expect(await as(CARA, "select * from albums")).toHaveLength(0);
  });

  it("stops anyone writing into a world they aren't in", async () => {
    await expect(
      as(CARA, "insert into memories (world_id, title, date) values ($1, 'Sneaky', '2026-12-01')", [
        world,
      ]),
    ).rejects.toThrow(/row-level security/);
    // Updates and deletes simply match nothing.
    await as(CARA, "update memories set title = 'Hacked'");
    await as(CARA, "delete from memories");
    const rows = await as<{ title: string }>(ALICE, "select title from memories");
    expect(rows.map((r) => r.title)).toEqual(["By the river"]);
  });

  it("won't let a member file something under another world", async () => {
    await expect(
      as(
        ALICE,
        "insert into memories (world_id, title, date) values ($1, 'Wrong place', '2026-12-01')",
        [carasWorld],
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("keeps a memory when its adventure or album is deleted", async () => {
    await as(BEN, "delete from adventures where id = $1", [adventure]);
    await as(BEN, "delete from albums where id = $1", [album]);
    const [m] = await as<{ adventure_id: string | null; album_id: string | null }>(
      ALICE,
      "select adventure_id, album_id from memories",
    );
    expect(m).toEqual({ adventure_id: null, album_id: null });
  });

  it("enforces the same limits as the app", async () => {
    await expect(
      as(ALICE, "insert into adventures (world_id, title, category) values ($1, 'x', 'nope')", [
        world,
      ]),
    ).rejects.toThrow(/check constraint/);
    await expect(
      as(
        ALICE,
        "insert into memories (world_id, title, date, keepsake) values ($1, 'x', '2026-12-01', 'spaceship')",
        [world],
      ),
    ).rejects.toThrow(/check constraint/);
    await expect(
      as(
        ALICE,
        "insert into memories (world_id, title, date, photo_paths) values ($1, 'x', '2026-12-01', '{a,b,c,d,e}')",
        [world],
      ),
    ).rejects.toThrow(/check constraint/);
  });

  it("keeps photos in a private bucket scoped to the world", async () => {
    const [bucket] = await db
      .query<{ public: boolean }>("select public from storage.buckets where id = 'photos'")
      .then((r) => r.rows);
    expect(bucket.public).toBe(false);

    await as(ALICE, "insert into storage.objects (bucket_id, name) values ('photos', $1)", [
      `${world}/m1/a.jpg`,
    ]);
    expect(await as(BEN, "select * from storage.objects")).toHaveLength(1);
    expect(await as(CARA, "select * from storage.objects")).toHaveLength(0);
    await expect(
      as(CARA, "insert into storage.objects (bucket_id, name) values ('photos', $1)", [
        `${world}/m1/b.jpg`,
      ]),
    ).rejects.toThrow(/row-level security/);
    await expect(
      as(ALICE, "insert into storage.objects (bucket_id, name) values ('photos', $1)", [
        "not-a-uuid/m1/c.jpg",
      ]),
    ).rejects.toThrow();
  });
});

describe("display names", () => {
  let world: string;
  beforeAll(async () => {
    world = (await as<{ world_id: string }>(ALICE, "select world_id from world_members"))[0]
      .world_id;
  });

  it("lets people set their own name, and both see it", async () => {
    await as(ALICE, "update world_members set display_name = 'Del' where user_id = $1", [ALICE]);
    await as(BEN, "update world_members set display_name = 'Ben' where user_id = $1", [BEN]);
    const names = await as<{ user_id: string; display_name: string }>(
      BEN,
      "select user_id, display_name from world_members order by display_name",
    );
    expect(names.map((n) => n.display_name)).toEqual(["Ben", "Del"]);
  });

  it("won't let anyone rename their partner", async () => {
    await as(BEN, "update world_members set display_name = 'Hacked' where user_id = $1", [ALICE]);
    const [row] = await as<{ display_name: string }>(
      ALICE,
      "select display_name from world_members where user_id = $1",
      [ALICE],
    );
    expect(row.display_name).toBe("Del");
  });

  it("won't let anyone outside the world rename its people", async () => {
    await as(CARA, "update world_members set display_name = 'Hacked'");
    const rows = await as<{ display_name: string }>(
      ALICE,
      "select display_name from world_members",
    );
    expect(rows.map((r) => r.display_name).sort()).toEqual(["Ben", "Del"]);
  });

  it("won't let a person move themselves into another world or take someone's seat", async () => {
    const carasWorld = (
      await as<{ world_id: string }>(CARA, "select world_id from world_members")
    )[0].world_id;
    await expect(
      as(ALICE, "update world_members set world_id = $1 where user_id = $2", [carasWorld, ALICE]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(ALICE, "update world_members set user_id = $1 where user_id = $2", [CARA, ALICE]),
    ).rejects.toThrow(/permission denied/);
    expect(world).not.toBe(carasWorld);
  });

  it("keeps names between 1 and 30 characters", async () => {
    await expect(
      as(ALICE, "update world_members set display_name = '' where user_id = $1", [ALICE]),
    ).rejects.toThrow(/check constraint/);
    await expect(
      as(ALICE, "update world_members set display_name = $1 where user_id = $2", [
        "x".repeat(31),
        ALICE,
      ]),
    ).rejects.toThrow(/check constraint/);
  });

  it("lets either member place a keepsake, keeps strangers out, and checks the values", async () => {
    const mem = (await as<{ id: string }>(ALICE, "select id from memories limit 1"))[0].id;
    await as(BEN, "update memories set terrarium_x = 40, terrarium_y = 70 where id = $1", [mem]);
    expect(
      await as(ALICE, "select terrarium_x, terrarium_y from memories where id = $1", [mem]),
    ).toEqual([{ terrarium_x: 40, terrarium_y: 70 }]);
    // someone outside the world changes nothing
    await as(CARA, "update memories set terrarium_x = 1, terrarium_y = 1");
    expect(
      (
        await as<{ terrarium_x: number }>(ALICE, "select terrarium_x from memories where id = $1", [
          mem,
        ])
      )[0].terrarium_x,
    ).toBe(40);
    await expect(
      as(ALICE, "update memories set terrarium_x = 101, terrarium_y = 5 where id = $1", [mem]),
    ).rejects.toThrow(/check constraint/);
    await expect(
      as(ALICE, "update memories set terrarium_x = 5, terrarium_y = null where id = $1", [mem]),
    ).rejects.toThrow(/check constraint/);
  });

  it("is safe to run the migration again", async () => {
    await db.exec(
      readFileSync(join(__dirname, "../supabase/migrations/0002_display_names.sql"), "utf8"),
    );
    await db.exec(
      readFileSync(join(__dirname, "../supabase/migrations/0003_keepsake_placement.sql"), "utf8"),
    );
    await db.exec(
      readFileSync(join(__dirname, "../supabase/migrations/0004_terrariums.sql"), "utf8"),
    );
    await db.exec(
      readFileSync(join(__dirname, "../supabase/migrations/0005_sketches.sql"), "utf8"),
    );
    await db.exec(
      readFileSync(join(__dirname, "../supabase/migrations/0006_idea_lists.sql"), "utf8"),
    );
  });
});

describe("terrariums", () => {
  let world: string;
  let other: string;
  const tanks = (user: string, w: string) =>
    as<{ id: string; name: string | null; closed_at: string | null; shrimp_colors: object }>(
      user,
      "select * from terrariums where world_id = $1 order by started_at, id",
      [w],
    );

  beforeAll(async () => {
    world = (
      await db.query<{ world_id: string }>(
        "select world_id from world_members where user_id = $1",
        [ALICE],
      )
    ).rows[0].world_id;
    const cara = await db.query<{ world_id: string }>(
      "select world_id from world_members where user_id = $1",
      [CARA],
    );
    other = cara.rows[0]?.world_id ?? (await createWorld(CARA));
  });

  it("gives a world one open tank, made on first ask and then reused", async () => {
    const first = (
      await as<{ current_terrarium: string }>(ALICE, "select current_terrarium($1)", [world])
    )[0].current_terrarium;
    const again = (
      await as<{ current_terrarium: string }>(BEN, "select current_terrarium($1)", [world])
    )[0].current_terrarium;
    expect(first).toBe(again);
    expect((await tanks(ALICE, world)).filter((t) => !t.closed_at)).toHaveLength(1);
  });

  it("puts every memory into the open tank", async () => {
    const rows = await db.query<{ terrarium_id: string | null }>(
      "select terrarium_id from memories where world_id = $1",
      [world],
    );
    expect(rows.rows.length).toBeGreaterThan(0);
    expect(new Set(rows.rows.map((r) => r.terrarium_id)).size).toBe(1);
    expect(rows.rows[0].terrarium_id).not.toBeNull();
  });

  it("keeps tanks private to their world", async () => {
    expect(await as(null, "select * from terrariums")).toHaveLength(0);
    const theirs = await tanks(CARA, world);
    expect(theirs).toHaveLength(0);
    expect(
      await as<{ current_terrarium: string | null }>(CARA, "select current_terrarium($1)", [world]),
    ).toEqual([{ current_terrarium: null }]);
  });

  it("lets a member choose their shrimp colour, and nothing else about the tank", async () => {
    const [open] = (await tanks(ALICE, world)).filter((t) => !t.closed_at);
    await as(
      ALICE,
      "update terrariums set shrimp_colors = jsonb_build_object($1::text, 'sky') where id = $2",
      [ALICE, open.id],
    );
    expect((await tanks(BEN, world))[0].shrimp_colors).toMatchObject({ [ALICE]: "sky" });
    await expect(
      as(ALICE, "update terrariums set closed_at = now() where id = $1", [open.id]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(ALICE, "update terrariums set name = 'sneaky' where id = $1", [open.id]),
    ).rejects.toThrow(/permission denied/);
    await as(CARA, "update terrariums set shrimp_colors = '{}' where id = $1", [open.id]);
    expect((await tanks(ALICE, world))[0].shrimp_colors).toMatchObject({ [ALICE]: "sky" });
    await expect(
      as(ALICE, "insert into terrariums (world_id) values ($1)", [world]),
    ).rejects.toThrow(/row-level security/);
  });

  it("won't put a memory in another world's tank", async () => {
    const [theirs] = await tanks(CARA, other);
    await expect(
      as(
        ALICE,
        "insert into memories (world_id, title, date, terrarium_id) values ($1, 'x', '2026-12-01', $2)",
        [world, theirs.id],
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it("closes a tank with a name, starts a fresh one with the same colours, and keeps memories where they were", async () => {
    const [before] = (await tanks(ALICE, world)).filter((t) => !t.closed_at);
    const kept = (await db.query("select id from memories where terrarium_id = $1", [before.id]))
      .rows.length;
    await expect(as(CARA, "select close_terrarium($1, 'mine now')", [world])).rejects.toThrow(
      /Not your world/,
    );
    const closedId = (
      await as<{ close_terrarium: string }>(BEN, "select close_terrarium($1, '  Summer  ')", [
        world,
      ])
    )[0].close_terrarium;
    expect(closedId).toBe(before.id);
    const all = await tanks(ALICE, world);
    const closed = all.find((t) => t.id === before.id)!;
    const fresh = all.filter((t) => !t.closed_at);
    expect(closed).toMatchObject({ name: "Summer" });
    expect(closed.closed_at).not.toBeNull();
    expect(fresh).toHaveLength(1);
    expect(fresh[0].shrimp_colors).toEqual(closed.shrimp_colors);
    expect(
      (await db.query("select id from memories where terrarium_id = $1", [before.id])).rows,
    ).toHaveLength(kept);
    // a closed tank's colours are fixed
    await as(ALICE, "update terrariums set shrimp_colors = '{}' where id = $1", [before.id]);
    expect(
      (await tanks(ALICE, world)).find((t) => t.id === before.id)!.shrimp_colors,
    ).toMatchObject({ [ALICE]: "sky" });
    // new memories land in the fresh tank
    await as(
      ALICE,
      "insert into memories (world_id, title, date) values ($1, 'After', '2026-12-09')",
      [world],
    );
    const landed = await db.query<{ terrarium_id: string }>(
      "select terrarium_id from memories where title = 'After'",
    );
    expect(landed.rows[0].terrarium_id).toBe(fresh[0].id);
  });

  it("allows only one open tank and checks the name length", async () => {
    await expect(db.exec(`insert into terrariums (world_id) values ('${world}')`)).rejects.toThrow(
      /duplicate key/,
    );
    await expect(
      as(BEN, "select close_terrarium($1, $2)", [world, "x".repeat(41)]),
    ).rejects.toThrow(/check constraint/);
  });

  it("moves existing memories into a first tank when the migration is added later", async () => {
    const old = new PGlite();
    await old.exec(PRELUDE);
    for (const f of ["0001_init.sql", "0002_display_names.sql", "0003_keepsake_placement.sql"])
      await old.exec(readFileSync(join(__dirname, "../supabase/migrations", f), "utf8"));
    await old.exec(`
      insert into auth.users (id) values ('${ALICE}');
      insert into worlds (id, name) values ('99999999-9999-9999-9999-999999999999', 'Old');
      insert into memories (world_id, title, date) values ('99999999-9999-9999-9999-999999999999', 'Early', '2026-11-01');
    `);
    const sql = readFileSync(join(__dirname, "../supabase/migrations/0004_terrariums.sql"), "utf8");
    await old.exec(sql);
    await old.exec(sql); // and again
    const rows = (
      await old.query<{ terrarium_id: string | null }>("select terrarium_id from memories")
    ).rows;
    expect(rows[0].terrarium_id).not.toBeNull();
    expect((await old.query("select * from terrariums")).rows).toHaveLength(1);
  });
});

describe("sketches", () => {
  let world: string;
  const good = JSON.stringify({
    kind: "animal",
    strokes: [{ color: "#344c3c", width: 4, points: [[1, 2]] }],
  });

  beforeAll(async () => {
    world = (
      await db.query<{ world_id: string }>(
        "select world_id from world_members where user_id = $1",
        [ALICE],
      )
    ).rows[0].world_id;
  });

  it("stores a drawing on a memory for either member to see", async () => {
    await as(
      ALICE,
      "insert into memories (world_id, title, date, sketch) values ($1, 'Drawn', '2026-12-09', $2::jsonb)",
      [world, good],
    );
    const seen = await as<{ sketch: { kind: string } }>(
      BEN,
      "select sketch from memories where title = 'Drawn'",
    );
    expect(seen[0].sketch.kind).toBe("animal");
  });

  it("keeps strangers out of it", async () => {
    expect(await as(CARA, "select * from memories where title = 'Drawn'")).toHaveLength(0);
    await as(CARA, "update memories set sketch = null where title = 'Drawn'");
    expect(
      (await as<{ sketch: unknown }>(ALICE, "select sketch from memories where title = 'Drawn'"))[0]
        .sketch,
    ).not.toBeNull();
  });

  it.each([
    ["an unknown kind", '{"kind":"rock","strokes":[{}]}'],
    ["no strokes", '{"kind":"item","strokes":[]}'],
    ["strokes that aren't a list", '{"kind":"item","strokes":"x"}'],
    ["something that isn't an object", "[1,2]"],
    [
      "too many strokes",
      JSON.stringify({ kind: "item", strokes: Array.from({ length: 41 }, () => ({})) }),
    ],
    [
      "an enormous drawing",
      JSON.stringify({ kind: "item", strokes: [{ pad: "x".repeat(61000) }] }),
    ],
  ])("refuses %s", async (_, bad) => {
    await expect(
      as(
        ALICE,
        "insert into memories (world_id, title, date, sketch) values ($1, 'Bad', '2026-12-09', $2::jsonb)",
        [world, bad],
      ),
    ).rejects.toThrow(/check constraint/);
  });

  it("is safe to run again", async () => {
    await db.exec(
      readFileSync(join(__dirname, "../supabase/migrations/0005_sketches.sql"), "utf8"),
    );
  });
});

describe("idea lists", () => {
  let world: string;
  const add = (user: string, list: string, category: string, title = "Idea") =>
    as(user, "insert into adventures (world_id, title, list, category) values ($1, $2, $3, $4)", [
      world,
      title,
      list,
      category,
    ]);

  beforeAll(async () => {
    world = (
      await db.query<{ world_id: string }>(
        "select world_id from world_members where user_id = $1",
        [ALICE],
      )
    ).rows[0].world_id;
  });

  it("puts an idea with no list into date ideas", async () => {
    await as(ALICE, "insert into adventures (world_id, title) values ($1, 'No list given')", [
      world,
    ]);
    const rows = await as<{ list: string }>(
      ALICE,
      "select list from adventures where title = 'No list given'",
    );
    expect(rows[0].list).toBe("date");
  });

  it("lets either member add to any list, and both see it", async () => {
    await add(ALICE, "watch", "film", "Film night");
    await add(BEN, "place", "culture", "Museum");
    const seen = await as<{ title: string; list: string }>(
      BEN,
      "select title, list from adventures where title in ('Film night','Museum') order by title",
    );
    expect(seen).toEqual([
      { title: "Film night", list: "watch" },
      { title: "Museum", list: "place" },
    ]);
  });

  it("holds the app's rule: a category must suit its list", async () => {
    await expect(add(ALICE, "watch", "food")).rejects.toThrow(/check constraint/);
    await expect(add(ALICE, "date", "film")).rejects.toThrow(/check constraint/);
    await expect(add(ALICE, "place", "creative")).rejects.toThrow(/check constraint/);
    await expect(add(ALICE, "nope", "other")).rejects.toThrow(/check constraint/);
  });

  it("keeps strangers out", async () => {
    await expect(add(CARA, "date", "other")).rejects.toThrow(/row-level security/);
    expect(await as(CARA, "select * from adventures where title = 'Film night'")).toHaveLength(0);
  });

  it("moves old ideas into a first list when added later, and runs twice", async () => {
    const old = new PGlite();
    await old.exec(PRELUDE);
    for (const f of [
      "0001_init.sql",
      "0002_display_names.sql",
      "0003_keepsake_placement.sql",
      "0004_terrariums.sql",
      "0005_sketches.sql",
    ])
      await old.exec(readFileSync(join(__dirname, "../supabase/migrations", f), "utf8"));
    await old.exec(`
      insert into worlds (id, name) values ('99999999-9999-9999-9999-999999999999', 'Old');
      insert into adventures (world_id, title, category) values ('99999999-9999-9999-9999-999999999999', 'Before lists', 'creative');
    `);
    const sql = readFileSync(join(__dirname, "../supabase/migrations/0006_idea_lists.sql"), "utf8");
    await old.exec(sql);
    await old.exec(sql);
    expect(
      (await old.query<{ list: string; category: string }>("select list, category from adventures"))
        .rows,
    ).toEqual([{ list: "date", category: "creative" }]);
  });
});

describe("little notes", () => {
  let world: string;
  let carasWorld: string;
  let noteId: string;
  beforeAll(async () => {
    world = (
      await db.query<{ world_id: string }>(
        "select world_id from world_members where user_id = $1",
        [ALICE],
      )
    ).rows[0].world_id;
    carasWorld = (
      await db.query<{ world_id: string }>(
        "select world_id from world_members where user_id = $1",
        [CARA],
      )
    ).rows[0].world_id;
  });

  it("lets a member write a note, and both members read it", async () => {
    noteId = (
      await as<{ id: string }>(
        ALICE,
        "insert into notes (world_id, body) values ($1, 'Back soon x') returning id",
        [world],
      )
    )[0].id;
    expect(await as(BEN, "select body from notes where id = $1", [noteId])).toHaveLength(1);
  });

  it("keeps notes private to the world and refuses writing as someone else", async () => {
    expect(await as(CARA, "select * from notes")).toHaveLength(0);
    await expect(
      as(CARA, "insert into notes (world_id, body) values ($1, 'hi')", [world]),
    ).rejects.toThrow();
    await expect(
      as(BEN, "insert into notes (world_id, author_id, body) values ($1, $2, 'fake')", [
        world,
        ALICE,
      ]),
    ).rejects.toThrow();
    await expect(
      as(CARA, "insert into notes (world_id, body) values ($1, '')", [carasWorld]),
    ).rejects.toThrow();
    await expect(
      as(ALICE, "insert into notes (world_id, body) values ($1, $2)", [world, "x".repeat(501)]),
    ).rejects.toThrow();
  });

  it("cannot be edited directly, and only the partner can open one", async () => {
    await as(ALICE, "update notes set body = 'changed' where id = $1", [noteId]);
    await as(BEN, "update notes set opened_at = null, body = 'changed' where id = $1", [noteId]);
    expect(
      (await as<{ body: string }>(BEN, "select body from notes where id = $1", [noteId]))[0].body,
    ).toBe("Back soon x");

    await as(ALICE, "select open_note($1)", [noteId]);
    expect(
      (
        await as<{ opened_at: string | null }>(ALICE, "select opened_at from notes where id = $1", [
          noteId,
        ])
      )[0].opened_at,
    ).toBeNull();
    await as(CARA, "select open_note($1)", [noteId]);
    expect(
      (
        await as<{ opened_at: string | null }>(BEN, "select opened_at from notes where id = $1", [
          noteId,
        ])
      )[0].opened_at,
    ).toBeNull();

    await as(BEN, "select open_note($1)", [noteId]);
    expect(
      (
        await as<{ opened_at: string | null }>(ALICE, "select opened_at from notes where id = $1", [
          noteId,
        ])
      )[0].opened_at,
    ).not.toBeNull();
  });

  it("lets only the author take a note back", async () => {
    await as(BEN, "delete from notes where id = $1", [noteId]);
    expect(await as(ALICE, "select 1 from notes where id = $1", [noteId])).toHaveLength(1);
    await as(ALICE, "delete from notes where id = $1", [noteId]);
    expect(await as(ALICE, "select 1 from notes where id = $1", [noteId])).toHaveLength(0);
  });

  it("runs twice without trouble", async () => {
    const sql = readFileSync(join(__dirname, "../supabase/migrations/0007_notes.sql"), "utf8");
    await db.exec(sql);
  });
});

describe("collections", () => {
  let world: string;
  let carasWorld: string;
  let colId: string;
  beforeAll(async () => {
    const q = async (u: string) =>
      (
        await db.query<{ world_id: string }>(
          "select world_id from world_members where user_id = $1",
          [u],
        )
      ).rows[0].world_id;
    world = await q(ALICE);
    carasWorld = await q(CARA);
  });

  it("lets both members add, see and tidy collections and items", async () => {
    colId = (
      await as<{ id: string }>(
        ALICE,
        "insert into collections (world_id, name) values ($1, 'Cafes') returning id",
        [world],
      )
    )[0].id;
    await as(
      BEN,
      "insert into collection_items (world_id, collection_id, title) values ($1, $2, 'Corner')",
      [world, colId],
    );
    expect(
      await as(ALICE, "select * from collection_items where collection_id = $1", [colId]),
    ).toHaveLength(1);
    await as(ALICE, "update collection_items set note = 'toast' where collection_id = $1", [colId]);
    expect(
      (
        await as<{ note: string }>(
          BEN,
          "select note from collection_items where collection_id = $1",
          [colId],
        )
      )[0].note,
    ).toBe("toast");
  });

  it("keeps them private to the world and checks the limits", async () => {
    expect(await as(CARA, "select * from collections")).toHaveLength(0);
    expect(await as(CARA, "select * from collection_items")).toHaveLength(0);
    await expect(
      as(CARA, "insert into collections (world_id, name) values ($1, 'x')", [world]),
    ).rejects.toThrow();
    await expect(
      as(
        CARA,
        "insert into collection_items (world_id, collection_id, title) values ($1, $2, 'x')",
        [carasWorld, colId],
      ),
    ).rejects.toThrow();
    await expect(
      as(ALICE, "insert into collections (world_id, name) values ($1, '')", [world]),
    ).rejects.toThrow();
    await expect(
      as(
        ALICE,
        "insert into collection_items (world_id, collection_id, title) values ($1, $2, $3)",
        [world, colId, "x".repeat(81)],
      ),
    ).rejects.toThrow();
  });

  it("removes items with their collection, and runs twice", async () => {
    await as(BEN, "delete from collections where id = $1", [colId]);
    expect(
      await as(ALICE, "select * from collection_items where collection_id = $1", [colId]),
    ).toHaveLength(0);
    const sql = readFileSync(
      join(__dirname, "../supabase/migrations/0008_collections.sql"),
      "utf8",
    );
    await db.exec(sql);
  });
});

describe("collection item memory links", () => {
  let world: string;
  let carasWorld: string;
  let col: string;
  let mem: string;
  let carasMem: string;
  beforeAll(async () => {
    // Re-running 0008 above restores its older function body; 0009 puts the memory check back.
    await db.exec(
      readFileSync(
        join(__dirname, "../supabase/migrations/0009_collection_memory_links.sql"),
        "utf8",
      ),
    );
    const q = async (u: string) =>
      (
        await db.query<{ world_id: string }>(
          "select world_id from world_members where user_id = $1",
          [u],
        )
      ).rows[0].world_id;
    world = await q(ALICE);
    // A separate world with its own memory, made directly so nobody here belongs to it.
    carasWorld = (
      await db.query<{ id: string }>("insert into worlds (name) values ('Elsewhere') returning id")
    ).rows[0].id;
    col = (
      await as<{ id: string }>(
        ALICE,
        "insert into collections (world_id, name) values ($1, 'Linked') returning id",
        [world],
      )
    )[0].id;
    mem = (
      await as<{ id: string }>(
        ALICE,
        "insert into memories (world_id, title, date) values ($1, 'M', '2026-12-01') returning id",
        [world],
      )
    )[0].id;
    carasMem = (
      await db.query<{ id: string }>(
        "insert into memories (world_id, title, date) values ($1, 'Far', '2026-12-01') returning id",
        [carasWorld],
      )
    ).rows[0].id;
  });

  it("links to a memory in the same world, never another world's", async () => {
    await as(
      BEN,
      "insert into collection_items (world_id, collection_id, title, memory_id) values ($1, $2, 'ok', $3)",
      [world, col, mem],
    );
    await expect(
      as(
        ALICE,
        "insert into collection_items (world_id, collection_id, title, memory_id) values ($1, $2, 'bad', $3)",
        [world, col, carasMem],
      ),
    ).rejects.toThrow();
  });

  it("unlinks when the memory is deleted, and re-runs cleanly", async () => {
    await as(ALICE, "delete from memories where id = $1", [mem]);
    const rows = await as<{ memory_id: string | null }>(
      ALICE,
      "select memory_id from collection_items where collection_id = $1 and title = 'ok'",
      [col],
    );
    expect(rows[0].memory_id).toBeNull();
    const sql = readFileSync(
      join(__dirname, "../supabase/migrations/0009_collection_memory_links.sql"),
      "utf8",
    );
    await db.exec(sql);
  });
});
