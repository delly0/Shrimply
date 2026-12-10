import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string } | null };

const DEFAULTS: Record<string, () => Row> = {
  adventures: () => ({
    list: "date",
    description: "",
    category: "other",
    status: "wishlist",
    location: "",
    link: "",
    proposed_date: null,
    notes: "",
    completed_date: null,
  }),
  albums: () => ({ description: "" }),
  memories: () => ({
    caption: "",
    body: "",
    location: "",
    tags: [],
    album_id: null,
    adventure_id: null,
    photo_paths: [],
    art: null,
    keepsake: null,
    terrarium_id: null,
    sketch: null,
  }),
  terrariums: () => ({ name: null, shrimp_colors: {}, closed_at: null }),
  notes: () => ({ opened_at: null }),
  world_members: () => ({}),
  collections: () => ({ description: "" }),
  collection_items: () => ({ note: "", memory_id: null, added_by: null }),
};

/** A tiny in-memory stand-in for the parts of supabase-js the repository uses. */
export function createFakeSupabase() {
  const tables: Record<string, Row[]> = {
    adventures: [],
    albums: [],
    memories: [],
    world_members: [],
    terrariums: [],
    notes: [],
    collections: [],
    collection_items: [],
  };
  const files = new Map<string, Blob>();
  const handlers: (() => void)[] = [];
  let tick = 0;
  const failUploads = { on: false };

  const openTank = (world: unknown): string => {
    let tank = tables.terrariums.find((t) => t.world_id === world && !t.closed_at);
    if (!tank) {
      tick += 1;
      tank = {
        id: crypto.randomUUID(),
        world_id: world,
        name: null,
        shrimp_colors: {},
        started_at: new Date(Date.UTC(2026, 11, 1, 0, 0, tick)).toISOString(),
        closed_at: null,
      };
      tables.terrariums.push(tank);
    }
    return tank.id as string;
  };

  class Query implements PromiseLike<Result> {
    private op: "select" | "insert" | "update" | "delete" = "select";
    private payload: Row = {};
    private filters: [string, unknown][] = [];
    private max = Infinity;
    constructor(private table: string) {}
    select() {
      return this;
    }
    insert(p: Row) {
      this.op = "insert";
      this.payload = p;
      return this;
    }
    update(p: Row) {
      this.op = "update";
      this.payload = p;
      return this;
    }
    delete() {
      this.op = "delete";
      return this;
    }
    eq(col: string, value: unknown) {
      this.filters.push([col, value]);
      return this;
    }
    order() {
      return this;
    }
    limit(n: number) {
      this.max = n;
      return this;
    }
    private matching() {
      return tables[this.table].filter((r) => this.filters.every(([c, v]) => r[c] === v));
    }
    private run(): Result {
      const rows = tables[this.table];
      if (this.op === "insert") {
        tick += 1;
        const row: Row = {
          id: crypto.randomUUID(),
          started_at: new Date(Date.UTC(2026, 11, 1, 0, 0, tick)).toISOString(),
          created_at: new Date(Date.UTC(2026, 11, 7, 0, 0, tick)).toISOString(),
          ...DEFAULTS[this.table](),
          ...structuredClone(this.payload),
        };
        // Like the database trigger: a new memory goes into the open tank.
        if (this.table === "memories" && !row.terrarium_id)
          row.terrarium_id = openTank(row.world_id);
        rows.push(row);
        return { data: [structuredClone(row)], error: null };
      }
      if (this.op === "update") {
        const hit = this.matching();
        hit.forEach((r) => Object.assign(r, structuredClone(this.payload)));
        return { data: structuredClone(hit), error: null };
      }
      if (this.op === "delete") {
        const hit = new Set(this.matching());
        tables[this.table] = rows.filter((r) => !hit.has(r));
        if (this.table === "collections")
          tables.collection_items = tables.collection_items.filter(
            (i) => ![...hit].some((c) => c.id === i.collection_id),
          );
        // Same as the database: deleting an adventure or album only unlinks memories.
        const ids = [...hit].map((r) => r.id);
        const link =
          this.table === "adventures"
            ? "adventure_id"
            : this.table === "albums"
              ? "album_id"
              : null;
        if (this.table === "memories")
          tables.collection_items.forEach((i) => ids.includes(i.memory_id) && (i.memory_id = null));
        if (link) tables.memories.forEach((m) => ids.includes(m[link]) && (m[link] = null));
        return { data: null, error: null };
      }
      return { data: structuredClone(this.matching().slice(0, this.max)), error: null };
    }
    then<A, B>(ok?: (v: Result) => A | PromiseLike<A>, bad?: (e: unknown) => B | PromiseLike<B>) {
      return Promise.resolve()
        .then(() => this.run())
        .then(ok, bad);
    }
  }

  const client = {
    from: (table: string) => new Query(table),
    rpc: async (name: string, args: Record<string, unknown>): Promise<Result> => {
      if (name === "current_terrarium") return { data: openTank(args.w), error: null };
      if (name === "open_note") {
        const n = tables.notes.find((x) => x.id === args.note_id);
        if (n && !n.opened_at) n.opened_at = new Date(Date.UTC(2026, 11, 9)).toISOString();
        return { data: null, error: null };
      }
      if (name === "close_terrarium") {
        const id = openTank(args.w);
        const tank = tables.terrariums.find((t) => t.id === id)!;
        tank.closed_at = new Date(Date.UTC(2026, 11, 8, 0, 0, (tick += 1))).toISOString();
        tank.name =
          typeof args.tank_name === "string" && args.tank_name.trim()
            ? args.tank_name.trim()
            : null;
        tick += 1;
        tables.terrariums.push({
          id: crypto.randomUUID(),
          world_id: args.w,
          name: null,
          shrimp_colors: structuredClone(tank.shrimp_colors),
          started_at: new Date(Date.UTC(2026, 11, 8, 0, 0, tick)).toISOString(),
          closed_at: null,
        });
        return { data: id, error: null };
      }
      return { data: null, error: { message: `unknown rpc ${name}` } };
    },
    storage: {
      from: () => ({
        upload: async (path: string, blob: Blob) => {
          if (failUploads.on) return { data: null, error: { message: "storage is down" } };
          files.set(path, blob);
          return { data: { path }, error: null };
        },
        createSignedUrls: async (paths: string[]) => ({
          data: paths.map((path) => ({
            path,
            signedUrl: `https://signed.test/${path}?t=1`,
            error: null,
          })),
          error: null,
        }),
        remove: async (paths: string[]) => {
          paths.forEach((p) => files.delete(p));
          return { data: null, error: null };
        },
      }),
    },
    channel: () => {
      const ch = {
        on: (_type: string, _filter: unknown, cb: () => void) => {
          handlers.push(cb);
          return ch;
        },
        subscribe: () => ch,
      };
      return ch;
    },
    removeChannel: async () => {
      handlers.length = 0;
      return "ok";
    },
  };

  return {
    client: client as unknown as SupabaseClient,
    tables,
    files,
    failUploads,
    /** Pretends the other person changed something. */
    emitChange: () => handlers[0]?.(), // one table changes at a time
    subscriberCount: () => handlers.length,
  };
}
