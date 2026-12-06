import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/ui/SectionPlaceholder";

export const metadata: Metadata = { title: "Quests" };

export default function Page() {
  return <SectionPlaceholder section="quests" />;
}
