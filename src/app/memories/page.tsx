import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/ui/SectionPlaceholder";

export const metadata: Metadata = { title: "Memories" };

export default function Page() {
  return <SectionPlaceholder section="memories" />;
}
