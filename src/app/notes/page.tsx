import type { Metadata } from "next";
import { NotesView } from "@/components/notes/NotesView";

export const metadata: Metadata = { title: "Little Notes" };

export default function Page() {
  return <NotesView />;
}
