import type { SupabaseClient } from "@supabase/supabase-js";

export interface WorldInfo {
  id: string;
  name: string;
  inviteCode: string;
  memberCount: number;
}

/** The world the signed-in person belongs to, or null if they haven't made or joined one. */
export async function loadWorld(client: SupabaseClient): Promise<WorldInfo | null> {
  const mine = await client.from("world_members").select("world_id").limit(1);
  if (mine.error) throw new Error(mine.error.message);
  const worldId = (mine.data?.[0] as { world_id: string } | undefined)?.world_id;
  if (!worldId) return null;

  const [world, members] = await Promise.all([
    client.from("worlds").select("id, name, invite_code").eq("id", worldId).limit(1),
    client.from("world_members").select("user_id").eq("world_id", worldId),
  ]);
  if (world.error) throw new Error(world.error.message);
  if (members.error) throw new Error(members.error.message);
  const row = world.data?.[0] as { id: string; name: string; invite_code: string } | undefined;
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code,
    memberCount: members.data?.length ?? 1,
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
