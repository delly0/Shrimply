import type { Metadata } from "next";
import { AdventuresView } from "@/components/adventures/AdventuresView";

export const metadata: Metadata = { title: "Adventures" };

export default function Page() {
  return <AdventuresView />;
}
