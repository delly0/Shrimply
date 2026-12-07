import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createWorld, joinWorld, loadWorld } from "@/lib/supabase/world";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { WorldSetup } from "@/components/auth/WorldSetup";
import { LiveGate } from "@/components/auth/LiveGate";
import { AccountCard } from "@/components/auth/AccountCard";
import { SessionProvider } from "@/components/auth/session";
import { ToastProvider } from "@/components/ui/Toast";
import { createFakeSupabase } from "./fake-supabase";

/* A fake that adds sign-in and the world functions on top of the data fake. */
type Member = { world_id: string; user_id: string };
function fakeBackend(opts: { signedIn?: boolean; member?: boolean } = {}) {
  const data = createFakeSupabase();
  const listeners = new Set<(e: string, s: unknown) => void>();
  const state = {
    session: opts.signedIn ? { user: { id: "u1", email: "a@b.co" } } : null,
    members: (opts.member ? [{ world_id: "w1", user_id: "u1" }] : []) as Member[],
    worlds: [{ id: "w1", name: "Our World", invite_code: "abcd1234" }],
    rpcError: null as string | null,
  };
  const setSession = (session: typeof state.session) => {
    state.session = session;
    listeners.forEach((l) => l("EVENT", session));
  };
  const table = (name: string) => {
    const rows = () => (name === "world_members" ? state.members : state.worlds);
    const q = {
      select: () => q,
      eq: () => q,
      limit: () => q,
      then: (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: rows(), error: null }).then(ok),
    };
    return q;
  };
  const client = {
    ...(data.client as unknown as object),
    from: (name: string) =>
      name === "world_members" || name === "worlds"
        ? table(name)
        : (data.client as SupabaseClient).from(name),
    rpc: vi.fn(async (fn: string) => {
      if (state.rpcError) return { data: null, error: { message: state.rpcError } };
      state.members = [{ world_id: "w1", user_id: "u1" }];
      return { data: fn === "create_world" ? "w1" : "w1", error: null };
    }),
    auth: {
      getSession: async () => ({ data: { session: state.session } }),
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        listeners.add(cb);
        return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
      },
      signInWithPassword: vi.fn(async ({ password }: { password: string }) => {
        if (password !== "correct-horse")
          return { error: { message: "Invalid login credentials" } };
        setSession({ user: { id: "u1", email: "a@b.co" } });
        return { error: null };
      }),
      signUp: vi.fn(async () => ({ data: { session: null }, error: null })),
      signOut: vi.fn(async () => {
        state.members = state.members; // unchanged on the server
        setSession(null);
        return { error: null };
      }),
    },
  } as unknown as SupabaseClient;
  return { client, state };
}

let backend: ReturnType<typeof fakeBackend>;
vi.mock("@/lib/supabase/client", () => ({
  supabaseConfigured: true,
  getSupabase: () => backend.client,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

beforeEach(() => {
  backend = fakeBackend();
});

describe("world helpers", () => {
  it("finds the world a person belongs to, or none", async () => {
    expect(await loadWorld(backend.client)).toBeNull();
    backend = fakeBackend({ signedIn: true, member: true });
    expect(await loadWorld(backend.client)).toEqual({
      id: "w1",
      name: "Our World",
      inviteCode: "abcd1234",
      memberCount: 1,
    });
  });

  it("turns database errors into readable messages", async () => {
    backend.state.rpcError = "That world is already full";
    await expect(joinWorld(backend.client, "abcd1234")).rejects.toThrow("already full");
    await expect(createWorld(backend.client)).rejects.toThrow("already full");
    await expect(joinWorld(backend.client, "  ")).rejects.toThrow(/invite code/);
  });
});

describe("AuthScreen", () => {
  it("asks for both fields, shows server errors, and signs in", async () => {
    const user = userEvent.setup();
    render(<AuthScreen client={backend.client} />);
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your email and password");

    await user.type(screen.getByLabelText("Email"), "a@b.co");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid login credentials");
  });

  it("checks password length when creating an account, then asks for email confirmation", async () => {
    const user = userEvent.setup();
    render(<AuthScreen client={backend.client} />);
    await user.click(screen.getByRole("button", { name: /Create an account/ }));
    await user.type(screen.getByLabelText("Email"), "a@b.co");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByRole("alert")).toHaveTextContent("at least 8");

    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "long-enough-pw");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/Check your email/);
  });
});

describe("WorldSetup", () => {
  it("starts a world, or joins one, and shows what went wrong", async () => {
    const user = userEvent.setup();
    const onDone = vi.fn();
    render(
      <WorldSetup client={backend.client} email="a@b.co" onDone={onDone} onSignOut={() => {}} />,
    );

    backend.state.rpcError = "That world is already full";
    await user.type(screen.getByLabelText("Invite code"), "abcd1234");
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already full");
    expect(onDone).not.toHaveBeenCalled();

    backend.state.rpcError = null;
    await user.click(screen.getByRole("button", { name: "Start our world" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });
});

describe("LiveGate", () => {
  it("walks from signed out, to sign in, to making a world, to the app", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <LiveGate>
          <p>The app itself</p>
        </LiveGate>
      </ToastProvider>,
    );
    expect(await screen.findByRole("heading", { name: "Shrimply" })).toBeInTheDocument();
    expect(screen.queryByText("The app itself")).toBeNull();

    await user.type(screen.getByLabelText("Email"), "a@b.co");
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: /set up your world/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start our world" }));
    expect(await screen.findByText("The app itself")).toBeInTheDocument();
  });

  it("goes straight to the app for a signed-in member, and back to sign-in on sign out", async () => {
    backend = fakeBackend({ signedIn: true, member: true });
    render(
      <ToastProvider>
        <LiveGate>
          <p>The app itself</p>
          <AccountCard />
        </LiveGate>
      </ToastProvider>,
    );
    expect(await screen.findByText("The app itself")).toBeInTheDocument();
    expect(screen.getByTestId("invite-code")).toHaveTextContent("abcd1234");

    await userEvent.setup().click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(screen.queryByText("The app itself")).toBeNull();
  });
});

describe("AccountCard", () => {
  const world = { id: "w", name: "Ours", inviteCode: "abcd1234", memberCount: 2 };
  const renderCard = (memberCount: number) =>
    render(
      <SessionProvider
        value={{ email: "a@b.co", world: { ...world, memberCount }, signOut: async () => {} }}
      >
        <AccountCard />
      </SessionProvider>,
    );

  it("shows the invite code only while waiting for a partner", () => {
    const { unmount } = renderCard(1);
    expect(screen.getByTestId("invite-code")).toHaveTextContent("abcd1234");
    unmount();
    renderCard(2);
    expect(screen.queryByTestId("invite-code")).toBeNull();
    expect(screen.getByText(/Both of you are in this world/)).toBeInTheDocument();
  });

  it("renders nothing when running on-device", () => {
    const { container } = render(<AccountCard />);
    expect(container).toBeEmptyDOMElement();
    expect(within(container).queryByText(/Signed in/)).toBeNull();
  });
});
