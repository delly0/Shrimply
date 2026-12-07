import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Shrimp } from "@/components/world/Shrimp";
import { Terrarium } from "@/components/world/Terrarium";
import { ProgressCard } from "@/components/world/ProgressCard";
import { HomeView } from "@/components/world/HomeView";
import { MemoriesView } from "@/components/memories/MemoriesView";
import { AdventuresView } from "@/components/adventures/AdventuresView";
import { ToastProvider } from "@/components/ui/Toast";
import { Nav } from "@/components/Nav";
import { RepositoryProvider } from "@/lib/data/client";
import { createSampleRepository } from "@/lib/data/sample";
import { SECTIONS } from "@/lib/sections";

let pathname = "/";
let search = "";
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ replace, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
}));

function renderWithRepo(ui: ReactNode) {
  const repo = createSampleRepository();
  const utils = render(
    <RepositoryProvider repository={repo}>
      <ToastProvider>{ui}</ToastProvider>
    </RepositoryProvider>,
  );
  return { repo, ...utils };
}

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
          totalXp: 300,
          decorationsUnlocked: 1,
          decorationsTotal: 8,
        }}
      />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });
});

describe("Nav", () => {
  it("lists every section, has no Quests, and marks the current page", () => {
    pathname = "/adventures";
    render(<Nav />);
    for (const s of SECTIONS) {
      expect(screen.getAllByRole("link", { name: new RegExp(s.short) }).length).toBeGreaterThan(0);
    }
    expect(screen.queryByRole("link", { name: /quests/i })).toBeNull();
    const current = screen.getAllByRole("link", { current: "page" });
    expect(current.length).toBeGreaterThan(0);
    current.forEach((el) => expect(el).toHaveAttribute("href", "/adventures"));
  });
});

describe("HomeView", () => {
  it("grows when an adventure is completed elsewhere in the app", async () => {
    const repo = createSampleRepository();
    const [world, summaries, activity] = await Promise.all([
      repo.getWorld(),
      repo.getSectionSummaries(),
      repo.getRecentActivity(3),
    ]);
    render(
      <RepositoryProvider repository={repo}>
        <HomeView initialWorld={world} initialSummaries={summaries} initialActivity={activity} />
      </RepositoryProvider>,
    );
    expect(await screen.findByRole("progressbar")).toHaveAttribute("aria-valuenow", "90");
    expect(
      screen.getByText(
        (_, el) => el?.tagName === "P" && el.textContent === "6 of 8 decorations found",
      ),
    ).toBeInTheDocument();

    await act(async () => {
      await repo.completeAdventure("a10", "2026-12-06"); // +60 -> 250 XP, unlocks the pebble path
    });

    expect(await screen.findByText(/7/, { selector: "strong" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "150");
    expect(screen.getByText(/Weekend by the coast/)).toBeInTheDocument();
  });
});

describe("AdventuresView", () => {
  const cards = () => screen.queryAllByTestId("adventure-card");

  it("shows the seeded adventures with status counts", async () => {
    renderWithRepo(<AdventuresView />);
    expect(await screen.findByText("Night markets")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^All 11/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Wishlist 3/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Planned 2/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Completed 6/ })).toBeInTheDocument();
  });

  it("filters by status, category and search, and explains empty results", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");

    await user.click(screen.getByRole("button", { name: /^Planned/ }));
    expect(cards()).toHaveLength(2);
    expect(cards().every((c) => c.dataset.status === "planned")).toBe(true);

    await user.click(screen.getByRole("button", { name: /^All/ }));
    await user.type(screen.getByRole("searchbox", { name: "Search adventures" }), "ramen");
    expect(cards()).toHaveLength(1);
    expect(screen.getByText("Ramen night")).toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox", { name: "Search adventures" }));
    await user.selectOptions(screen.getByLabelText("Filter by category"), "creative");
    expect(
      cards()
        .map((c) => within(c).getByRole("heading").textContent)
        .sort(),
    ).toEqual(["Make a terrarium together", "Pottery workshop"]);

    await user.type(screen.getByRole("searchbox", { name: "Search adventures" }), "zzzz");
    expect(screen.getByTestId("empty-state")).toHaveTextContent(/nothing matches/i);
  });

  it("adds an adventure and shows validation errors for a missing name", async () => {
    const user = userEvent.setup();
    const { repo } = renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");

    await user.click(screen.getByRole("button", { name: "Add an adventure" }));
    const dialog = screen.getByRole("dialog", { name: "Add an adventure" });
    await user.click(within(dialog).getByRole("button", { name: "Add it" }));
    expect(await within(dialog).findByText("Give it a name")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("What's the adventure?")).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    await user.type(within(dialog).getByLabelText("What's the adventure?"), "Lantern walk");
    await user.click(within(dialog).getByRole("button", { name: /^Curious/ }));
    await user.click(within(dialog).getByRole("button", { name: "Add it" }));

    expect(await screen.findByText("Lantern walk")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    const created = (await repo.listAdventures()).find((a) => a.title === "Lantern walk");
    expect(created).toMatchObject({ status: "wishlist", questLevel: "curious", xp: 40 });
  });

  it("closes the form with Escape", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");
    await user.click(screen.getByRole("button", { name: "Add an adventure" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("prefills the form from a quest idea", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");
    await user.click(screen.getByRole("button", { name: /Have a picnic/ }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("What's the adventure?")).toHaveValue("Have a picnic");
    expect(within(dialog).getByRole("button", { name: /^Cosy/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("marks an adventure done, celebrates with XP, and moves it to completed", async () => {
    const user = userEvent.setup();
    const { repo } = renderWithRepo(<AdventuresView />);
    await screen.findByText("Ramen night");

    await user.click(screen.getByRole("button", { name: "Mark “Ramen night” done" }));

    const toast = await screen.findByTestId("toast");
    expect(toast).toHaveTextContent("+20 XP");
    expect(toast).toHaveTextContent("Ramen night");
    expect((await repo.listAdventures()).find((a) => a.title === "Ramen night")?.status).toBe(
      "completed",
    );
    expect(screen.queryByRole("button", { name: "Mark “Ramen night” done" })).toBeNull();

    await user.click(screen.getByRole("button", { name: /^Completed/ }));
    expect(screen.getByTestId("timeline")).toHaveTextContent("Ramen night");
  });

  it("asks before removing, and can be cancelled", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Ramen night");

    await user.click(screen.getByRole("button", { name: "Delete “Ramen night”" }));
    await user.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.getByText("Ramen night")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete “Ramen night”" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));
    expect(screen.queryByText("Ramen night")).toBeNull();
  });

  it("edits an adventure and can plan it from the wishlist", async () => {
    const user = userEvent.setup();
    const { repo } = renderWithRepo(<AdventuresView />);
    await screen.findByText("Ramen night");

    await user.click(screen.getByRole("button", { name: "Plan “Ramen night”" }));
    const dialog = screen.getByRole("dialog", { name: "Edit adventure" });
    expect(within(dialog).getByLabelText("Status")).toHaveValue("planned");
    await user.type(within(dialog).getByLabelText("When? (optional)"), "2026-12-30");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    const saved = (await repo.listAdventures()).find((a) => a.title === "Ramen night");
    expect(saved).toMatchObject({ status: "planned", proposedDate: "2026-12-30" });
  });

  it("does not offer 'Completed' as a status for adventures that aren't done yet", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Ramen night");
    await user.click(screen.getByRole("button", { name: "Edit “Ramen night”" }));
    const options = within(screen.getByLabelText("Status"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(options).toEqual(["Wishlist", "Planned"]);
  });

  it("resets demo data after confirmation", async () => {
    const user = userEvent.setup();
    const { repo } = renderWithRepo(<AdventuresView />);
    await screen.findByText("Ramen night");
    await repo.deleteAdventure("a11");
    await user.click(await screen.findByRole("button", { name: "Reset demo data" }));
    await user.click(screen.getByRole("button", { name: "Yes, reset everything" }));
    expect(await screen.findByText("Ramen night")).toBeInTheDocument();
  });
});

describe("MemoriesView", () => {
  it("shows seeded memories and filters by album and search", async () => {
    const user = userEvent.setup();
    renderWithRepo(<MemoriesView />);
    expect(
      await screen.findByRole("button", { name: /Open memory: Picnic by the river/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByTestId("memory-card")).toHaveLength(8);

    await user.click(screen.getByRole("button", { name: /^Firsts/ }));
    expect(screen.getAllByTestId("memory-card")).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: /^All memories/ }));
    await user.type(screen.getByRole("searchbox", { name: "Search memories" }), "dumplings");
    expect(screen.getAllByTestId("memory-card")).toHaveLength(1);
  });

  it("validates, then keeps a new memory", async () => {
    const user = userEvent.setup();
    const { repo } = renderWithRepo(<MemoriesView />);
    await screen.findAllByTestId("memory-card");
    await user.click(screen.getByRole("button", { name: "Keep a memory" }));
    const dialog = screen.getByRole("dialog", { name: "Keep a memory" });
    await user.click(within(dialog).getByRole("button", { name: "Keep it" }));
    expect(await within(dialog).findByText("Give this memory a name")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText("What happened?"), "Lantern walk");
    await user.click(within(dialog).getByRole("button", { name: "Keep it" }));
    expect(
      await screen.findByRole("button", { name: /Open memory: Lantern walk/ }),
    ).toBeInTheDocument();
    expect((await repo.listMemories()).some((m) => m.title === "Lantern walk")).toBe(true);
  });

  it("opens the prefilled form from an adventure link", async () => {
    search = "from=a1";
    try {
      renderWithRepo(<MemoriesView />);
      const dialog = await screen.findByRole("dialog", { name: "Keep a memory" });
      expect(within(dialog).getByLabelText("What happened?")).toHaveValue("Picnic by the river");
      expect(replace).toHaveBeenCalledWith("/memories");
    } finally {
      search = "";
    }
  });
});
