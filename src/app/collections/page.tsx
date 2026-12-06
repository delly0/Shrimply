import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/ui/SectionPlaceholder";

export const metadata: Metadata = { title: "Collections" };

export default function Page() {
  return <SectionPlaceholder section="collections" />;
}
