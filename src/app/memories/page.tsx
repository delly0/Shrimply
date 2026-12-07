import type { Metadata } from "next";
import { Suspense } from "react";
import { MemoriesView } from "@/components/memories/MemoriesView";

export const metadata: Metadata = { title: "Memories" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-forest/70">Opening the scrapbook…</p>}>
      <MemoriesView />
    </Suspense>
  );
}
