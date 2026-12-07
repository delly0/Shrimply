import type { SupabaseClient } from "@supabase/supabase-js";

export const MAX_NAME = 30;

export interface WorldMember {
  userId: string;
  /** What they asked to be called; null until they choose. */
  name: string | null;
}

export interface WorldInfo {
  id: string;
  name: string;
  inviteCode: string;
  memberCount: number;
  members: WorldMember[];
  myId: string;
  /** The signed-in person's own display name, if they've chosen one. */
  myName: string | null;
}

/** The world the signed-in person belongs to, or null if they haven't made or joined one. */
export async function loadWorld(client: SupabaseClient, userId: string): Promise<WorldInfo | null> {
  const mine = await client.from("world_members").select("world_id").eq("user_id", userId).limit(1);
  if (mine.error) throw new Error(mine.error.message);
  const worldId = (mine.data?.[0] as { world_id: string } | undefined)?.world_id;
  if (!worldId) return null;

  const [world, members] = await Promise.all([
    client.from("worlds").select("id, name, invite_code").eq("id", worldId).limit(1),
    client.from("world_members").select("user_id, display_name").eq("world_id", worldId),
  ]);
  if (world.error) throw new Error(world.error.message);
  if (members.error) throw new Error(members.error.message);
  const row = world.data?.[0] as { id: string; name: string; invite_code: string } | undefined;
  if (!row) return null;
  const list = ((members.data ?? []) as { user_id: string; display_name: string | null }[]).map(
    (m) => ({
      userId: m.user_id,
      name: m.display_name?.trim() || null,
    }),
  );
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code,
    memberCount: list.length || 1,
    members: list,
    myId: userId,
    myName: list.find((m) => m.userId === userId)?.name ?? null,
  };
}

export async function createWorld(client: SupabaseClient, name = "Our World"): Promise<void> {
  const { error } = await client.rpc("create_world", { world_name: name });
  if (error) throw new Error(error.message);
}

export async function joinWorld(client: SupabaseClient, code: string): Promise<void> {
  if (!code.trim()) throw new Error("Paste the invite code your partner shared with you");
  const { error } = await client.rpc("join_world", { code });
  if (error) throw new Error(error.message);
}

/** Returns the cleaned name, or throws a message that's fine to show. */
export function cleanDisplayName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) throw new Error("Pick a name for yourself");
  if (name.length > MAX_NAME) throw new Error(`Keep it to ${MAX_NAME} characters or fewer`);
  return name;
}

export async function setDisplayName(
  client: SupabaseClient,
  userId: string,
  raw: string,
): Promise<string> {
  const name = cleanDisplayName(raw);
  const { error } = await client
    .from("world_members")
    .update({ display_name: name })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  return name;
}
