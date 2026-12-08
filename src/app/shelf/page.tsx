import type { Metadata } from "next";
import { Suspense } from "react";
import { ShelfView } from "@/components/world/ShelfView";

export const metadata: Metadata = { title: "Our shelf" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-forest/70">Dusting the shelf…</p>}>
      <ShelfView />
    </Suspense>
  );
}
