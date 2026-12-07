import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string } | null };

const DEFAULTS: Record<string, () => Row> = {
  adventures: () => ({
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
  }),
};

/** A tiny in-memory stand-in for the parts of supabase-js the repository uses. */
export function createFakeSupabase() {
  const tables: Record<string, Row[]> = {
    adventures: [],
    albums: [],
    memories: [],
    world_members: [],
  };
  const files = new Map<string, Blob>();
  const handlers: (() => void)[] = [];
  let tick = 0;
  const failUploads = { on: false };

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
          created_at: new Date(Date.UTC(2026, 11, 7, 0, 0, tick)).toISOString(),
          ...DEFAULTS[this.table](),
          ...structuredClone(this.payload),
        };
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
        // Same as the database: deleting an adventure or album only unlinks memories.
        const ids = [...hit].map((r) => r.id);
        const link =
          this.table === "adventures"
            ? "adventure_id"
            : this.table === "albums"
              ? "album_id"
              : null;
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
