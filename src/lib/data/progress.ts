/**
 * XP and levels. Level n needs n × 100 XP to complete, so levels get a little
 * slower as the world grows. Everything is derived from total XP, so there is
 * no separate "progress" state to keep in sync.
 */
export function progressFromXp(totalXp: number) {
  const total = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let remaining = total;
  let need = 100;
  while (remaining >= need) {
    remaining -= need;
    level += 1;
    need = level * 100;
  }
  return { level, xp: remaining, xpForNextLevel: need, totalXp: total };
}
