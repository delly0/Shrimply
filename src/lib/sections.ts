import type { SectionKey } from "./data/types";

export interface SectionMeta {
  key: SectionKey;
  href: string;
  label: string;
  short: string;
  description: string;
}

export const SECTIONS: SectionMeta[] = [
  {
    key: "world",
    href: "/",
    label: "Our World",
    short: "World",
    description: "Our living little terrarium.",
  },
  {
    key: "adventures",
    href: "/adventures",
    label: "Adventures",
    short: "Adventures",
    description: "Places and plans to look forward to.",
  },
  {
    key: "memories",
    href: "/memories",
    label: "Memories",
    short: "Memories",
    description: "A scrapbook of the little moments.",
  },
  {
    key: "quests",
    href: "/quests",
    label: "Quests",
    short: "Quests",
    description: "Gentle things to try together.",
  },
  {
    key: "notes",
    href: "/notes",
    label: "Little Notes",
    short: "Notes",
    description: "Messages tucked away for each other.",
  },
  {
    key: "collections",
    href: "/collections",
    label: "Collections",
    short: "Collections",
    description: "Things we both love, kept together.",
  },
];
