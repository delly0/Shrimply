import type { Metadata } from "next";
import { SectionPlaceholder } from "@/components/ui/SectionPlaceholder";

export const metadata: Metadata = { title: "Adventures" };

export default function Page() {
  return <SectionPlaceholder section="adventures" />;
}
