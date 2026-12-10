import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Shrimp } from "@/components/world/Shrimp";
import { Terrarium } from "@/components/world/Terrarium";
import { KeepsakesCard } from "@/components/world/KeepsakesCard";
import { HomeView } from "@/components/world/HomeView";
import { SketchPad } from "@/components/memories/SketchPad";
import { MemoryForm } from "@/components/memories/MemoryForm";
import { SketchArt } from "@/components/memories/SketchArt";
import { ShelfView } from "@/components/world/ShelfView";
import { MemoriesView } from "@/components/memories/MemoriesView";
import { AdventuresView } from "@/components/adventures/AdventuresView";
import { NotesView } from "@/components/notes/NotesView";
import { CollectionsView } from "@/components/collections/CollectionsView";
import { CalendarView } from "@/components/calendar/CalendarView";
import { emptyAdventureInput } from "@/lib/data/adventures";
import { ToastProvider } from "@/components/ui/Toast";
import { Nav } from "@/components/Nav";
import { emptyMemoryInput } from "@/lib/data/memories";
import { RepositoryProvider } from "@/lib/data/client";
import { createFixtureRepository } from "./fixtures";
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
  const repo = createFixtureRepository();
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
    const world = await createFixtureRepository().getWorld();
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

  it("draws a keepsake per memory, each linking to its memory", async () => {
    const world = await createFixtureRepository().getWorld();
    const { container } = render(<Terrarium world={world} />);
    expect(container.querySelectorAll("[data-memory]")).toHaveLength(8);
    expect(screen.getAllByTestId("keepsake")).toHaveLength(8);
    expect(screen.getByRole("link", { name: "Open memory: Glasshouse day" })).toHaveAttribute(
      "href",
      "/memories?open=m4",
    );
  });

  it("arranges keepsakes with the keyboard, and can put them back", async () => {
    const world = await createFixtureRepository().getWorld();
    const onMove = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(<Terrarium world={world} onMove={onMove} />);
    expect(screen.queryByTestId("keepsake-handle")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Arrange" }));
    expect(screen.getAllByTestId("keepsake-handle")).toHaveLength(8);
    expect(screen.queryByText("Put them back")).toBeNull();

    const d = world.decorations.find((x) => x.name === "Glasshouse day")!;
    screen.getByRole("button", { name: "Move Glasshouse day" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onMove).toHaveBeenLastCalledWith("m4", { x: d.x + 2, y: 85 });
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(onMove).toHaveBeenLastCalledWith("m4", { x: d.x - 8, y: 85 });

    const placed = world.decorations.map((x) => (x.memoryId === "m4" ? { ...x, y: 90 } : x));
    rerender(<Terrarium world={{ ...world, decorations: placed }} onMove={onMove} />);
    await userEvent.click(screen.getByText("Put them back"));
    expect(onMove).toHaveBeenLastCalledWith("m4", null);
    await userEvent.click(screen.getByRole("button", { name: "Done arranging" }));
    expect(screen.getAllByTestId("keepsake")).toHaveLength(8);
  });

  it("offers no arranging when it cannot save", async () => {
    render(<Terrarium world={await createFixtureRepository().getWorld()} />);
    expect(screen.queryByRole("button", { name: "Arrange" })).toBeNull();
  });

  it("draws keepsakes from photo memories larger", async () => {
    const world = await createFixtureRepository().getWorld();
    world.decorations[2] = { ...world.decorations[2], size: "large" };
    const { container } = render(<Terrarium world={world} />);
    expect(container.querySelectorAll('[data-size="large"]').length).toBeGreaterThan(0);
  });
});

describe("KeepsakesCard", () => {
  it("counts keepsakes and never nudges about photos", () => {
    render(<KeepsakesCard progress={{ memories: 5, withPhotos: 2, withoutPhotos: 3 }} />);
    expect(screen.getByText("5 keepsakes")).toBeInTheDocument();
    expect(screen.queryByText(/photo\./)).toBeNull();
    expect(screen.queryByText(/waiting/)).toBeNull();
  });

  it("uses the singular for one keepsake", () => {
    render(<KeepsakesCard progress={{ memories: 1, withPhotos: 1, withoutPhotos: 0 }} />);
    expect(screen.getByText("1 keepsake")).toBeInTheDocument();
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
  it("grows when a memory is kept elsewhere in the app", async () => {
    const repo = createFixtureRepository();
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
    expect(await screen.findByText("8 keepsakes")).toBeInTheDocument();
    expect(screen.getAllByTestId("keepsake")).toHaveLength(8);

    await act(async () => {
      await repo.createMemory({ ...emptyMemoryInput("2026-12-06"), title: "Lantern walk" });
    });

    expect(await screen.findByText("9 keepsakes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open memory: Lantern walk" })).toBeInTheDocument();
  });
});

describe("moving keepsakes", () => {
  const line = [
    {
      color: "#344c3c",
      width: 4,
      points: [
        [10, 90],
        [40, 20],
      ] as [number, number][],
    },
  ];
  const worldWith = async () => {
    const world = await createFixtureRepository().getWorld();
    const kept = world.decorations.filter((d) => d.memoryId);
    const sketches = ["item", "animal", "plant"] as const;
    world.decorations = world.decorations.map((d) => {
      const i = kept.indexOf(d);
      return i >= 0 && i < 3 ? { ...d, sketch: { kind: sketches[i], strokes: line } } : d;
    });
    return world;
  };

  it("sways plants and wanders animals, and leaves items and presets alone", async () => {
    const { container } = render(<Terrarium world={await worldWith()} />);
    expect(container.querySelectorAll(".sketch-animal")).toHaveLength(1);
    expect(container.querySelectorAll(".sketch-plant")).toHaveLength(1);
    expect(container.querySelectorAll("[data-sketch]")).toHaveLength(3);
    expect(container.querySelector('[data-sketch="item"] .sketch-animal')).toBeNull();
    expect(container.querySelector('[data-sketch="item"] .sketch-plant')).toBeNull();
    const animal = container.querySelector<SVGGElement>(".sketch-animal")!;
    expect(animal.style.getPropertyValue("--dur")).toMatch(/^\d+(\.\d+)?s$/);
    expect(Number(animal.style.getPropertyValue("--l"))).toBeGreaterThanOrEqual(0);
  });

  it("holds the terrarium still while arranging", async () => {
    render(<Terrarium world={await worldWith()} onMove={vi.fn()} />);
    expect(screen.getByTestId("terrarium")).not.toHaveAttribute("data-arranging");
    await userEvent.click(screen.getByRole("button", { name: "Arrange" }));
    expect(screen.getByTestId("terrarium")).toHaveAttribute("data-arranging", "true");
  });
});

describe("terrarium shelves in the home view", () => {
  const renderHome = async () => {
    const repo = createFixtureRepository();
    const [world, summaries, activity] = await Promise.all([
      repo.getWorld(),
      repo.getSectionSummaries(),
      repo.getRecentActivity(3),
    ]);
    render(
      <ToastProvider>
        <RepositoryProvider repository={repo}>
          <HomeView initialWorld={world} initialSummaries={summaries} initialActivity={activity} />
        </RepositoryProvider>
      </ToastProvider>,
    );
    return repo;
  };

  it("shows two shrimp and lets you change the colour of yours", async () => {
    await renderHome();
    expect(screen.getByTestId("shrimp")).toHaveAttribute("data-color", "coral");
    expect(screen.getByTestId("shrimp-partner")).toHaveAttribute("data-color", "coral");
    const group = screen.getByRole("radiogroup", { name: "Your shrimp's colour" });
    await userEvent.click(within(group).getByRole("radio", { name: "Sky" }));
    await waitFor(() => expect(screen.getByTestId("shrimp")).toHaveAttribute("data-color", "sky"));
    expect(screen.getByTestId("shrimp-partner")).toHaveAttribute("data-color", "coral");
    expect(within(group).getByRole("radio", { name: "Sky" })).toBeChecked();
  });

  it("closes the terrarium when asked, onto the shelf, and starts an empty one", async () => {
    const repo = await renderHome();
    expect(await screen.findByText("8 keepsakes")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Close this terrarium" }));
    const dialog = await screen.findByRole("dialog", { name: "Close this terrarium?" });
    await userEvent.type(within(dialog).getByLabelText(/A name for it/), "Winter");
    await userEvent.click(within(dialog).getByRole("button", { name: "Close it" }));

    expect(await screen.findByText("0 keepsakes")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    const [open, shelved] = await repo.listTerrariums();
    expect(open.memoryCount).toBe(0);
    expect(shelved).toMatchObject({ name: "Winter", memoryCount: 8 });
  });

  it("lets you change your mind", async () => {
    const repo = await renderHome();
    await userEvent.click(screen.getByRole("button", { name: "Close this terrarium" }));
    await userEvent.click(await screen.findByRole("button", { name: "Not yet" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await repo.listTerrariums()).toHaveLength(1);
  });

  it("explains a name that is too long", async () => {
    await renderHome();
    await userEvent.click(screen.getByRole("button", { name: "Close this terrarium" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(/A name for it/), "x".repeat(41));
    await userEvent.click(within(dialog).getByRole("button", { name: "Close it" }));
    expect(await within(dialog).findByText(/under 40 characters/)).toBeInTheDocument();
  });

  it("links to the shelf", async () => {
    await renderHome();
    expect(screen.getByRole("link", { name: "Our shelf" })).toHaveAttribute("href", "/shelf");
  });
});

describe("ShelfView", () => {
  it("lists the open tank and each closed one, and opens a closed one as it was", async () => {
    const repo = createFixtureRepository();
    const closed = await repo.closeTerrarium("Autumn");
    await repo.createMemory({ ...emptyMemoryInput("2026-12-06"), title: "Fresh start" });
    search = "";
    const { unmount } = render(
      <RepositoryProvider repository={repo}>
        <ShelfView />
      </RepositoryProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Autumn" })).toBeInTheDocument();
    expect(screen.getByText(/8 keepsakes/)).toBeInTheDocument();
    expect(screen.getByText(/1 keepsake$/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Filling now" })).toHaveAttribute("href", "/");
    expect(screen.getAllByRole("button", { name: "Look inside" })).toHaveLength(1);
    unmount();

    search = `tank=${closed.id}`;
    render(
      <RepositoryProvider repository={repo}>
        <ShelfView />
      </RepositoryProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Autumn", level: 1 })).toBeInTheDocument();
    expect(screen.getAllByTestId("keepsake")).toHaveLength(8);
    expect(screen.queryByRole("link", { name: "Open memory: Fresh start" })).toBeNull();
    search = "";
  });

  it("says so when the terrarium isn't there", async () => {
    search = "tank=nope";
    render(
      <RepositoryProvider repository={createFixtureRepository()}>
        <ShelfView />
      </RepositoryProvider>,
    );
    expect(await screen.findByText(/isn't on your shelf/)).toBeInTheDocument();
    search = "";
  });
});

describe("SketchPad", () => {
  // jsdom has no layout or pointer events: give the canvas a 200px square and use mouse events.
  const draw = (canvas: Element, from: [number, number], to: [number, number]) => {
    fireEvent.pointerDown(canvas, { clientX: from[0], clientY: from[1], pointerId: 1 });
    fireEvent.pointerMove(canvas, {
      clientX: (from[0] + to[0]) / 2,
      clientY: (from[1] + to[1]) / 2,
    });
    fireEvent.pointerMove(canvas, { clientX: to[0], clientY: to[1] });
    fireEvent.pointerUp(canvas, { clientX: to[0], clientY: to[1] });
  };
  const setup = () => {
    (window as unknown as { PointerEvent: unknown }).PointerEvent = window.MouseEvent;
    Element.prototype.setPointerCapture = vi.fn();
    SVGElement.prototype.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 200,
        height: 200,
        right: 200,
        bottom: 200,
        x: 0,
        y: 0,
      }) as DOMRect;
  };

  it("draws strokes, undoes them, and hands back the drawing", async () => {
    setup();
    const onDone = vi.fn();
    render(<SketchPad initial={null} onDone={onDone} onCancel={vi.fn()} />);
    const canvas = screen.getByTestId("sketch-canvas");
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();

    await userEvent.click(screen.getByRole("radio", { name: "Coral" }));
    await userEvent.click(screen.getByRole("radio", { name: "Bold" }));
    draw(canvas, [20, 180], [100, 40]);
    draw(canvas, [120, 180], [160, 60]);
    expect(canvas.querySelectorAll("path")).toHaveLength(2);

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(canvas.querySelectorAll("path")).toHaveLength(1);

    await userEvent.click(screen.getByLabelText(/Plant/));
    await userEvent.click(screen.getByRole("button", { name: "Use this drawing" }));
    const sketch = onDone.mock.calls[0][0];
    expect(sketch.kind).toBe("plant");
    expect(sketch.strokes).toHaveLength(1);
    expect(sketch.strokes[0]).toMatchObject({ color: "#c47a5f", width: 7 });
    expect(sketch.strokes[0].points[0]).toEqual([10, 90]);
    expect(sketch.strokes[0].points.at(-1)).toEqual([50, 20]);
  });

  it("asks for a drawing before it will save one", async () => {
    setup();
    const onDone = vi.fn();
    render(<SketchPad initial={null} onDone={onDone} onCancel={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Use this drawing" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Draw something first");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("clears, and can be cancelled", async () => {
    setup();
    const onCancel = vi.fn();
    render(<SketchPad initial={null} onDone={vi.fn()} onCancel={onCancel} />);
    const canvas = screen.getByTestId("sketch-canvas");
    draw(canvas, [10, 10], [90, 90]);
    expect(canvas.querySelectorAll("path")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(canvas.querySelectorAll("path")).toHaveLength(0);
    await userEvent.click(screen.getByRole("button", { name: "Never mind" }));
    expect(onCancel).toHaveBeenCalled();
  });

  it("starts from an existing drawing", () => {
    setup();
    const initial = {
      kind: "animal" as const,
      strokes: [
        {
          color: "#344c3c",
          width: 4,
          points: [
            [1, 1],
            [9, 9],
          ] as [number, number][],
        },
      ],
    };
    render(<SketchPad initial={initial} onDone={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByTestId("sketch-canvas").querySelectorAll("path")).toHaveLength(1);
    expect(screen.getByLabelText(/Animal/)).toBeChecked();
  });

  it("renders a drawing as art", () => {
    const { container } = render(
      <SketchArt
        sketch={{ kind: "item", strokes: [{ color: "#344c3c", width: 2, points: [[5, 5]] }] }}
      />,
    );
    expect(container.querySelector("path")).not.toBeNull();
  });
});

describe("MemoryForm drawing option", () => {
  const props = {
    initial: emptyMemoryInput("2026-12-06"),
    albums: [],
    adventures: [],
    submitLabel: "Keep it",
    onCancel: vi.fn(),
  };

  it("offers a preset or your own drawing, and sends the drawing", async () => {
    (window as unknown as { PointerEvent: unknown }).PointerEvent = window.MouseEvent;
    Element.prototype.setPointerCapture = vi.fn();
    SVGElement.prototype.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 200,
        height: 200,
        right: 200,
        bottom: 200,
        x: 0,
        y: 0,
      }) as DOMRect;
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<MemoryForm {...props} onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("What happened?"), "Pond day");
    expect(screen.getByLabelText("In the terrarium")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Draw your own instead" }));
    expect(screen.queryByLabelText("In the terrarium")).toBeNull();
    const canvas = screen.getByTestId("sketch-canvas");
    fireEvent.pointerDown(canvas, { clientX: 20, clientY: 180, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 100, clientY: 60 });
    fireEvent.pointerUp(canvas, { clientX: 100, clientY: 60 });
    await userEvent.click(screen.getByLabelText(/Animal/));
    await userEvent.click(screen.getByRole("button", { name: "Use this drawing" }));

    const chosen = screen.getByTestId("sketch-chosen");
    expect(chosen).toHaveTextContent("Your drawing (animal)");
    await userEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(onSubmit.mock.calls[0][0].sketch).toMatchObject({ kind: "animal" });
  });

  it("goes back to a preset", async () => {
    const initial = {
      ...emptyMemoryInput("2026-12-06"),
      sketch: {
        kind: "item" as const,
        strokes: [{ color: "#344c3c", width: 4, points: [[1, 1]] as [number, number][] }],
      },
    };
    render(<MemoryForm {...props} initial={initial} onSubmit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Use a preset instead" }));
    expect(screen.getByLabelText("In the terrarium")).toBeInTheDocument();
    expect(screen.queryByTestId("sketch-chosen")).toBeNull();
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

    await user.click(screen.getByRole("button", { name: /^All \d/ }));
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
    await user.click(within(dialog).getByRole("button", { name: "Add it" }));

    expect(await screen.findByText("Lantern walk")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    const created = (await repo.listAdventures()).find((a) => a.title === "Lantern walk");
    expect(created).toMatchObject({ status: "wishlist" });
  });

  it("splits ideas into lists, with counts for each, and filters by them", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");
    const lists = screen.getByRole("group", { name: "Filter by list" });
    expect(within(lists).getByRole("button", { name: /^All lists 11/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(lists).getByRole("button", { name: /^Date ideas 8/ })).toBeInTheDocument();
    expect(within(lists).getByRole("button", { name: /^Watch together 0/ })).toBeInTheDocument();
    expect(within(lists).getByRole("button", { name: /^Places 3/ })).toBeInTheDocument();

    await user.click(within(lists).getByRole("button", { name: /^Places/ }));
    expect(screen.getAllByTestId("adventure-card")).toHaveLength(3);
    expect(screen.queryByText("Night markets")).toBeNull();
    // status counts follow the list
    expect(screen.getByRole("button", { name: /^All 3/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Completed 2/ })).toBeInTheDocument();
  });

  it("shows only the categories that suit the list, and drops one that doesn't", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");
    const filter = screen.getByLabelText("Filter by category");
    await user.selectOptions(filter, "creative");
    expect(screen.getAllByTestId("adventure-card")).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: /^Places/ }));
    expect(filter).toHaveValue("all");
    expect(within(filter).queryByRole("option", { name: "Film" })).toBeNull();
    expect(within(filter).getByRole("option", { name: "Culture" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Watch together/ }));
    expect(within(filter).getByRole("option", { name: "Film" })).toBeInTheDocument();
    expect(within(filter).queryByRole("option", { name: "Outdoors" })).toBeNull();
  });

  it("adds a film to Watch together, opening the form on the list you're in", async () => {
    const user = userEvent.setup();
    const { repo } = renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");
    await user.click(screen.getByRole("button", { name: /^Watch together/ }));
    expect(screen.getByText(/Nothing in watch together yet/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add an adventure" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Watch together")).toBeChecked();
    const category = within(dialog).getByLabelText("Category");
    expect(within(category).getByRole("option", { name: "Series" })).toBeInTheDocument();
    expect(within(category).queryByRole("option", { name: "Outdoors" })).toBeNull();
    await user.selectOptions(category, "film");
    await user.type(within(dialog).getByLabelText("What's the adventure?"), "Cosy film night");
    await user.click(within(dialog).getByRole("button", { name: "Add it" }));

    expect(await screen.findByText("Cosy film night")).toBeInTheDocument();
    expect((await repo.listAdventures()).find((a) => a.title === "Cosy film night")).toMatchObject({
      list: "watch",
      category: "film",
    });
    expect(screen.getByRole("button", { name: /^Watch together 1/ })).toBeInTheDocument();
  });

  it("changes the category to 'Other' when you move to a list that doesn't have it", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");
    await user.click(screen.getByRole("button", { name: "Add an adventure" }));
    const dialog = screen.getByRole("dialog");
    await user.selectOptions(within(dialog).getByLabelText("Category"), "outdoors");
    await user.click(within(dialog).getByLabelText("Places"));
    expect(within(dialog).getByLabelText("Category")).toHaveValue("outdoors"); // fits both
    await user.click(within(dialog).getByLabelText("Watch together"));
    expect(within(dialog).getByLabelText("Category")).toHaveValue("other");
  });

  it("only suggests ideas for the list you're looking at", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");
    await user.click(screen.getByRole("button", { name: /^Watch together/ }));
    expect(screen.getByRole("button", { name: "Start a series together" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Have a picnic/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Start a series together" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("Watch together")).toBeChecked();
    expect(within(dialog).getByLabelText("Category")).toHaveValue("series");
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

  it("prefills the form from an idea", async () => {
    const user = userEvent.setup();
    renderWithRepo(<AdventuresView />);
    await screen.findByText("Night markets");
    await user.click(screen.getByRole("button", { name: /Have a picnic/ }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText("What's the adventure?")).toHaveValue("Have a picnic");
  });

  it("marks an adventure done, offers to keep a memory, and moves it to completed", async () => {
    const user = userEvent.setup();
    const { repo } = renderWithRepo(<AdventuresView />);
    await screen.findByText("Ramen night");

    await user.click(screen.getByRole("button", { name: "Mark “Ramen night” done" }));

    const toast = await screen.findByTestId("toast");
    expect(toast).toHaveTextContent("Ramen night");
    expect(within(toast).getByRole("button", { name: "Keep a memory" })).toBeInTheDocument();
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

  it("clears everything on this device after confirmation", async () => {
    const user = userEvent.setup();
    const { repo } = renderWithRepo(<AdventuresView />);
    await screen.findByText("Ramen night");
    await repo.deleteAdventure("a11");
    await user.click(await screen.findByRole("button", { name: "Clear all data on this device" }));
    await user.click(screen.getByRole("button", { name: "Yes, clear everything" }));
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

  it("shows who kept each memory when the world has two people", async () => {
    const base = createFixtureRepository();
    const memories = (await base.listMemories()).map((m, i) => ({
      ...m,
      createdBy: i % 2 ? "u2" : "u1",
    }));
    const repo = {
      ...base,
      listMemories: async () => memories,
      listMembers: async () => [
        { userId: "u1", name: "Del", isMe: true },
        { userId: "u2", name: "Ben", isMe: false },
      ],
    } as typeof base;
    render(
      <RepositoryProvider repository={repo}>
        <ToastProvider>
          <MemoriesView />
        </ToastProvider>
      </RepositoryProvider>,
    );
    await screen.findAllByTestId("memory-card");
    await waitFor(() => expect(screen.getAllByTestId("kept-by")).toHaveLength(8));
    expect(screen.getAllByText(/Kept by Del/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Kept by Ben/).length).toBeGreaterThan(0);
  });

  it("says nothing about who kept memories on a single device", async () => {
    renderWithRepo(<MemoriesView />);
    await screen.findAllByTestId("memory-card");
    expect(screen.queryByTestId("kept-by")).toBeNull();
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

describe("NotesView", () => {
  const partnerNote = {
    id: "n1",
    body: "Left you the good biscuits",
    authorId: "ben",
    authorName: "Ben",
    mine: false,
    createdAt: "2026-12-08T09:00:00.000Z",
    openedAt: null,
  };

  function renderNotes() {
    const repo = createFixtureRepository(undefined, [partnerNote]);
    render(
      <RepositoryProvider repository={repo}>
        <ToastProvider>
          <NotesView />
        </ToastProvider>
      </RepositoryProvider>,
    );
    return repo;
  }

  it("keeps a partner's note folded until it is opened, and records that", async () => {
    const repo = renderNotes();
    expect(await screen.findByText(/From Ben/)).toBeInTheDocument();
    expect(screen.queryByText("Left you the good biscuits")).toBeNull();
    await userEvent.setup().click(screen.getByRole("button", { name: /Open the note from Ben/ }));
    expect(await screen.findByText("Left you the good biscuits")).toBeInTheDocument();
    await waitFor(async () => expect((await repo.listNotes())[0].openedAt).not.toBeNull());
  });

  it("writes a note, checks it first, and lets you take it back after a confirmation", async () => {
    const user = userEvent.setup();
    const repo = renderNotes();
    await screen.findByText(/From Ben/);
    await user.click(screen.getByRole("button", { name: "Tuck it away" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Write a few words first");

    await user.type(screen.getByLabelText("Leave a note"), "Back by six");
    await user.click(screen.getByRole("button", { name: "Tuck it away" }));
    expect(await screen.findByText("Back by six")).toBeInTheDocument();
    expect(screen.getByText(/From you/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Take back" }));
    await user.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.getByText("Back by six")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Take back" }));
    await user.click(screen.getByRole("button", { name: "Yes, take it back" }));
    await waitFor(async () => expect(await repo.listNotes()).toHaveLength(1));
    expect(screen.queryByText("Back by six")).toBeNull();
  });

  it("says nothing is here, without pushing", async () => {
    const repo = createFixtureRepository();
    render(
      <RepositoryProvider repository={repo}>
        <ToastProvider>
          <NotesView />
        </ToastProvider>
      </RepositoryProvider>,
    );
    expect(await screen.findByText(/Nothing here yet/)).toBeInTheDocument();
  });
});

describe("CollectionsView", () => {
  function renderCollections() {
    const repo = createFixtureRepository();
    render(
      <RepositoryProvider repository={repo}>
        <ToastProvider>
          <CollectionsView />
        </ToastProvider>
      </RepositoryProvider>,
    );
    return repo;
  }

  it("starts empty without pushing, then starts a collection and fills it", async () => {
    const user = userEvent.setup();
    const repo = renderCollections();
    expect(await screen.findByText(/Nothing collected yet/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Start a collection" }));
    await user.click(screen.getByRole("button", { name: "Start it" }));
    expect(await screen.findByText("Give the collection a name")).toBeInTheDocument();
    await user.type(screen.getByLabelText("What are you collecting?"), "Favourite cafes");
    await user.click(screen.getByRole("button", { name: "Start it" }));
    expect(await screen.findByRole("heading", { name: "Favourite cafes" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("What is it?")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Add to Favourite cafes"), "Corner Bakehouse");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("Corner Bakehouse")).toBeInTheDocument();
    expect((await repo.listCollections())[0].items).toHaveLength(1);

    await user.click(
      screen.getByRole("button", { name: "Remove Corner Bakehouse from Favourite cafes" }),
    );
    await waitFor(() => expect(screen.queryByText("Corner Bakehouse")).toBeNull());
  });

  it("asks before removing a whole collection", async () => {
    const user = userEvent.setup();
    const repo = renderCollections();
    await repo.createCollection({ name: "Songs", description: "" });
    await user.click(await screen.findByRole("button", { name: "Remove the collection Songs" }));
    await user.click(screen.getByRole("button", { name: "Keep it" }));
    expect(screen.getByRole("heading", { name: "Songs" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove the collection Songs" }));
    await user.click(screen.getByRole("button", { name: "Remove it" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Songs" })).toBeNull());
  });
});

describe("CalendarView", () => {
  it("shows a month, the selected day's things, and moves between months", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T12:00:00"));
    try {
      const repo = createFixtureRepository();
      const a = await repo.createAdventure({
        ...emptyAdventureInput(),
        title: "Lantern walk",
        status: "planned",
        proposedDate: "2026-12-20",
      });
      render(
        <RepositoryProvider repository={repo}>
          <ToastProvider>
            <CalendarView />
          </ToastProvider>
        </RepositoryProvider>,
      );
      expect(await screen.findByRole("heading", { name: "December 2026" })).toBeInTheDocument();
      expect(screen.getByText("Nothing on this day.")).toBeInTheDocument();
      fireEvent.click(screen.getByTestId("day-2026-12-20"));
      expect(await screen.findByRole("link", { name: /Lantern walk/ })).toHaveAttribute(
        "href",
        "/adventures",
      );
      fireEvent.click(screen.getByRole("button", { name: "Next month" }));
      expect(screen.getByRole("heading", { name: "January 2027" })).toBeInTheDocument();
      expect(a.id).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Terrarium sky", () => {
  async function tank(now: string, closedAt: string | null = null) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(now));
    // Pin the device's zone so the hemisphere guess doesn't depend on where tests run.
    const real = Intl.DateTimeFormat;
    vi.spyOn(Intl, "DateTimeFormat").mockImplementation(((...args: unknown[]) => {
      const f = new real(...(args as ConstructorParameters<typeof real>));
      const ro = f.resolvedOptions.bind(f);
      f.resolvedOptions = () => ({ ...ro(), timeZone: "Europe/London" });
      return f;
    }) as unknown as typeof Intl.DateTimeFormat);
    const repo = createFixtureRepository();
    const world = await repo.getWorld();
    render(<Terrarium world={{ ...world, terrarium: { ...world.terrarium, closedAt } }} />);
    return screen.getByTestId("terrarium");
  }
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("follows this device's clock: season, and fireflies only at night", async () => {
    const el = await tank("2026-07-15T22:30:00");
    await waitFor(() => expect(el).toHaveAttribute("data-phase", "night"));
    expect(el.dataset.season).toBe("summer");
    expect(screen.getAllByTestId("glow").length).toBeGreaterThan(0);
  });

  it("is plain daylight at midday", async () => {
    const el = await tank("2026-07-15T12:00:00");
    await waitFor(() => expect(el).toHaveAttribute("data-season", "summer"));
    expect(el).toHaveAttribute("data-phase", "day");
    expect(screen.queryAllByTestId("glow")).toHaveLength(0);
  });

  it("keeps a closed terrarium as it was the day it closed, always in daylight", async () => {
    const el = await tank("2026-07-15T23:00:00", "2026-01-10T12:00:00.000Z");
    await waitFor(() => expect(el).toHaveAttribute("data-season", "winter"));
    expect(el).toHaveAttribute("data-phase", "day");
  });
});

describe("memory links in collections", () => {
  it("links a memory when adding, shows it as a link, and lists the collection on the memory", async () => {
    const user = userEvent.setup();
    const repo = createFixtureRepository();
    const [mem] = await repo.listMemories();
    render(
      <RepositoryProvider repository={repo}>
        <ToastProvider>
          <CollectionsView />
        </ToastProvider>
      </RepositoryProvider>,
    );
    await repo.createCollection({ name: "Cafes", description: "" });
    await user.type(await screen.findByLabelText("Add to Cafes"), "Corner");
    await user.selectOptions(screen.getByLabelText(/Link a memory to Cafes/), mem.id);
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByRole("link", { name: `Memory: ${mem.title}` })).toHaveAttribute(
      "href",
      `/memories?open=${mem.id}`,
    );
  });
});
