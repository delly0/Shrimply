"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SECTIONS } from "@/lib/sections";
import { Shrimp } from "@/components/world/Shrimp";
import { SectionIcon } from "@/components/ui/SectionIcon";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Nav() {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop: a quiet side rail */}
      <aside className="border-forest/10 hidden w-64 shrink-0 flex-col gap-8 border-r px-6 py-10 md:flex">
        <Link href="/" className="group flex items-center gap-3" aria-label="Somewhere, home">
          <Shrimp className="h-9 w-14 transition-transform group-hover:-translate-y-0.5" />
          <span className="font-serif text-2xl font-medium">Somewhere</span>
        </Link>
        <nav aria-label="Main">
          <ul className="flex flex-col gap-1">
            {SECTIONS.map((s) => {
              const active = isActive(pathname, s.href);
              return (
                <li key={s.key}>
                  <Link
                    href={s.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-[0.95rem] transition-colors ${
                      active
                        ? "bg-forest text-ivory shadow-glass"
                        : "text-forest/80 hover:bg-water/50"
                    }`}
                  >
                    <SectionIcon name={s.key} className="h-5 w-5" />
                    {s.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <p className="font-hand text-fern mt-auto text-xl leading-tight">
          Somewhere to keep our little things.
        </p>
      </aside>

      {/* Mobile: floating glass tab bar */}
      <nav
        aria-label="Main"
        className="bg-ivory/80 shadow-glass fixed inset-x-3 bottom-3 z-40 rounded-[1.75rem] border border-white/40 px-1 py-1.5 backdrop-blur-md md:hidden"
      >
        <ul className="flex items-stretch justify-between">
          {SECTIONS.map((s) => {
            const active = isActive(pathname, s.href);
            return (
              <li key={s.key} className="flex-1">
                <Link
                  href={s.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 text-[0.65rem] ${
                    active ? "bg-forest text-ivory" : "text-forest/75"
                  }`}
                >
                  <SectionIcon name={s.key} className="h-5 w-5" />
                  {s.short}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
