import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Shrimp } from "@/components/world/Shrimp";
import { Terrarium } from "@/components/world/Terrarium";
import { ProgressCard } from "@/components/world/ProgressCard";
import { Nav } from "@/components/Nav";
import { createSampleRepository } from "@/lib/data/sample";
import { SECTIONS } from "@/lib/sections";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

describe("Shrimp", () => {
  it("is decorative unless given a title", () => {
    const { container } = render(<Shrimp />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("exposes an accessible name when titled", () => {
    render(<Shrimp title="The little shrimp" />);
    expect(screen.getByRole("img", { name: "The little shrimp" })).toBeInTheDocument();
  });
});

describe("Terrarium", () => {
  it("renders a link per section and greets when the shrimp is clicked", async () => {
    const world = await createSampleRepository().getWorld();
    render(<Terrarium world={world} />);
    for (const h of world.hotspots) {
      expect(screen.getByRole("link", { name: h.label })).toHaveAttribute("href", `/${h.section}`);
    }
    const shrimp = screen.getByTestId("shrimp");
    expect(shrimp).toHaveAttribute("data-mood", "idle");
    await userEvent.click(shrimp);
    expect(shrimp).toHaveAttribute("data-mood", "happy");
    expect(screen.getByRole("status")).toHaveTextContent("hello!");
  });

  it("shows locked decorations as faded, with their hint", async () => {
    const world = await createSampleRepository().getWorld();
    const { container } = render(<Terrarium world={world} />);
    const locked = container.querySelectorAll('[data-unlocked="false"]');
    expect(locked).toHaveLength(world.decorations.filter((d) => !d.unlocked).length);
  });
});

describe("ProgressCard", () => {
  it("exposes progress to assistive tech", () => {
    render(
      <ProgressCard
        progress={{
          level: 2,
          xp: 100,
          xpForNextLevel: 400,
          decorationsUnlocked: 1,
          decorationsTotal: 8,
        }}
      />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });
});

describe("Nav", () => {
  it("lists every section and marks the current page", () => {
    pathname = "/quests";
    render(<Nav />);
    for (const s of SECTIONS) {
      expect(screen.getAllByRole("link", { name: new RegExp(s.short) }).length).toBeGreaterThan(0);
    }
    const current = screen.getAllByRole("link", { current: "page" });
    expect(current.length).toBeGreaterThan(0);
    current.forEach((el) => expect(el).toHaveAttribute("href", "/quests"));
  });
});
