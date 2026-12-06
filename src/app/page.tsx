import { getRepository } from "@/lib/data";
import { HomeView } from "@/components/world/HomeView";

export default async function HomePage() {
  const repo = getRepository();
  const [world, summaries, activity] = await Promise.all([
    repo.getWorld(),
    repo.getSectionSummaries(),
    repo.getRecentActivity(3),
  ]);

  return <HomeView initialWorld={world} initialSummaries={summaries} initialActivity={activity} />;
}
