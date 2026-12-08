import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  cleanDisplayName,
  createWorld,
  joinWorld,
  loadWorld,
  setDisplayName,
} from "@/lib/supabase/world";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { WorldSetup } from "@/components/auth/WorldSetup";
import { LiveGate } from "@/components/auth/LiveGate";
import { AccountCard } from "@/components/auth/AccountCard";
import { SessionProvider } from "@/components/auth/session";
import { ToastProvider } from "@/components/ui/Toast";
import { parseAuthLink, passwordProblem } from "@/lib/supabase/recovery";
import { createFakeSupabase } from "./fake-supabase";

/* A fake that adds sign-in and the world functions on top of the data fake. */
type Member = { world_id: string; user_id: string; display_name: string | null };
function fakeBackend(
  opts: { signedIn?: boolean; member?: boolean; named?: boolean; partner?: boolean } = {},
) {
  const data = createFakeSupabase();
  const listeners = new Set<(e: string, s: unknown) => void>();
  const state = {
    session: opts.signedIn ? { user: { id: "u1", email: "a@b.co" } } : null,
    members: [
      ...(opts.member
        ? [{ world_id: "w1", user_id: "u1", display_name: opts.named ? "Del" : null }]
        : []),
      ...(opts.partner ? [{ world_id: "w1", user_id: "u2", display_name: "Ben" }] : []),
    ] as Member[],
    worlds: [{ id: "w1", name: "Our World", invite_code: "abcd1234" }],
    rpcError: null as string | null,
    updateError: null as string | null,
  };
  const setSession = (session: typeof state.session) => {
    state.session = session;
    listeners.forEach((l) => l("EVENT", session));
  };
  const table = (name: string) => {
    const rows = () => (name === "world_members" ? state.members : state.worlds);
    let patch: Record<string, unknown> | null = null;
    const q = {
      select: () => q,
      eq: () => q,
      limit: () => q,
      update: (p: Record<string, unknown>) => {
        patch = p;
        return q;
      },
      then: (ok: (v: unknown) => unknown) => {
        if (patch) {
          if (state.updateError)
            return Promise.resolve({ error: { message: state.updateError } }).then(ok);
          state.members.filter((m) => m.user_id === "u1").forEach((m) => Object.assign(m, patch));
          return Promise.resolve({ data: null, error: null }).then(ok);
        }
        return Promise.resolve({ data: rows(), error: null }).then(ok);
      },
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
      state.members = [{ world_id: "w1", user_id: "u1", display_name: null }];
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
      resetPasswordForEmail: vi.fn(async () => ({ error: null })),
      setSession: vi.fn(async ({ access_token }: { access_token: string }) => {
        if (access_token === "bad") return { error: { message: "invalid" } };
        setSession({ user: { id: "u1", email: "a@b.co" } });
        return { error: null };
      }),
      updateUser: vi.fn(async ({ password }: { password: string }) =>
        password === "rejected-pw"
          ? { error: { message: "Same as old password" } }
          : { error: null },
      ),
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
    expect(await loadWorld(backend.client, "u1")).toBeNull();
    backend = fakeBackend({ signedIn: true, member: true });
    expect(await loadWorld(backend.client, "u1")).toEqual({
      id: "w1",
      name: "Our World",
      inviteCode: "abcd1234",
      memberCount: 1,
      members: [{ userId: "u1", name: null }],
      myId: "u1",
      myName: null,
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

    expect(
      await screen.findByRole("heading", { name: /what should we call you/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "That's me" }));
    expect(await screen.findByText("Pick a name for yourself")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Your name or nickname/), "  Del  ");
    await user.click(screen.getByRole("button", { name: "That's me" }));
    expect(await screen.findByText("The app itself")).toBeInTheDocument();
    expect(backend.state.members[0].display_name).toBe("Del");
  });

  it("goes straight to the app for a signed-in member, and back to sign-in on sign out", async () => {
    backend = fakeBackend({ signedIn: true, member: true, named: true });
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

describe("display names", () => {
  it("cleans names, and refuses empty or very long ones", () => {
    expect(cleanDisplayName("  Del   Rose ")).toBe("Del Rose");
    expect(() => cleanDisplayName("   ")).toThrow(/Pick a name/);
    expect(() => cleanDisplayName("x".repeat(31))).toThrow(/30 characters/);
  });

  it("saves a name, and reports database errors", async () => {
    backend = fakeBackend({ signedIn: true, member: true });
    expect(await setDisplayName(backend.client, "u1", " Del ")).toBe("Del");
    expect(backend.state.members[0].display_name).toBe("Del");
    backend.state.updateError = "permission denied";
    await expect(setDisplayName(backend.client, "u1", "Del")).rejects.toThrow("permission denied");
  });

  it("lets someone with a name see their partner's name on the account card", async () => {
    backend = fakeBackend({ signedIn: true, member: true, named: true, partner: true });
    render(
      <ToastProvider>
        <LiveGate>
          <AccountCard />
        </LiveGate>
      </ToastProvider>,
    );
    expect(await screen.findByText("Ben")).toBeInTheDocument();
    expect(screen.getByText("Del")).toBeInTheDocument();
    expect(screen.queryByTestId("invite-code")).toBeNull();
  });

  it("changes your name from the account card", async () => {
    const user = userEvent.setup();
    backend = fakeBackend({ signedIn: true, member: true, named: true });
    render(
      <ToastProvider>
        <LiveGate>
          <AccountCard />
        </LiveGate>
      </ToastProvider>,
    );
    await user.click(await screen.findByRole("button", { name: "Change name" }));
    await user.clear(screen.getByLabelText("Your name"));
    await user.type(screen.getByLabelText("Your name"), "Delly");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Delly")).toBeInTheDocument();
    expect(backend.state.members[0].display_name).toBe("Delly");

    await user.click(screen.getByRole("button", { name: "Change name" }));
    await user.clear(screen.getByLabelText("Your name"));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Pick a name");
  });
});

describe("AccountCard", () => {
  const world = {
    id: "w",
    name: "Ours",
    inviteCode: "abcd1234",
    memberCount: 2,
    myId: "u1",
    myName: "Del",
    members: [
      { userId: "u1", name: "Del" },
      { userId: "u2", name: "Ben" },
    ],
  };
  const renderCard = (memberCount: number) =>
    render(
      <SessionProvider
        value={{
          email: "a@b.co",
          world: { ...world, memberCount },
          signOut: async () => {},
          setName: async (n) => n,
        }}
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
    expect(screen.getByText("Ben")).toBeInTheDocument();
  });

  it("renders nothing when running on-device", () => {
    const { container } = render(<AccountCard />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("password reset", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("reads what an emailed link leaves in the address", () => {
    expect(parseAuthLink("")).toBeNull();
    expect(parseAuthLink("#access_token=a&refresh_token=r&type=recovery")).toEqual({
      kind: "recovery",
      accessToken: "a",
      refreshToken: "r",
    });
    expect(parseAuthLink("#access_token=a&refresh_token=r&type=signup")).toBeNull();
    const expired = parseAuthLink("#error=access_denied&error_code=otp_expired");
    expect(expired).toMatchObject({ kind: "error" });
    expect(expired && "message" in expired && expired.message).toMatch(/expired/);
  });

  it("checks a new password pair", () => {
    expect(passwordProblem("short", "short")).toMatch(/at least 8/);
    expect(passwordProblem("long-enough-pw", "different-pw1")).toMatch(/match/);
    expect(passwordProblem("long-enough-pw", "long-enough-pw")).toBeNull();
  });

  it("asks for a link from the sign-in screen without saying whether the email exists", async () => {
    const user = userEvent.setup();
    render(<AuthScreen client={backend.client} />);
    await user.click(screen.getByRole("button", { name: "Forgot your password?" }));
    expect(screen.queryByLabelText("Password")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Send me a link" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/email you signed up with/);

    await user.type(screen.getByLabelText("Email"), " a@b.co ");
    await user.click(screen.getByRole("button", { name: "Send me a link" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/If that email has an account/);
    expect(backend.client.auth.resetPasswordForEmail).toHaveBeenCalledWith("a@b.co", {
      redirectTo: window.location.origin,
    });
    await user.click(screen.getByRole("button", { name: "Back to sign in" }));
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("lets someone who followed the link choose a new password, then carries on", async () => {
    window.history.replaceState(null, "", "/#access_token=a&refresh_token=r&type=recovery");
    backend = fakeBackend({ signedIn: false, member: true, named: true });
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <LiveGate>
          <p>The app itself</p>
        </LiveGate>
      </ToastProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Choose a new password" }),
    ).toBeInTheDocument();
    expect(window.location.hash).toBe("");
    expect(screen.queryByText("The app itself")).toBeNull();

    await user.type(screen.getByLabelText("New password"), "brand-new-pw");
    await user.type(screen.getByLabelText("Once more"), "brand-new-pw2");
    await user.click(screen.getByRole("button", { name: "Save and come in" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/match/);

    await user.clear(screen.getByLabelText("Once more"));
    await user.type(screen.getByLabelText("Once more"), "brand-new-pw");
    await user.click(screen.getByRole("button", { name: "Save and come in" }));
    expect(await screen.findByText("The app itself")).toBeInTheDocument();
    expect(backend.client.auth.updateUser).toHaveBeenCalledWith({ password: "brand-new-pw" });
  });

  it("shows a friendly message for an expired link on the sign-in screen", async () => {
    window.history.replaceState(null, "", "/#error=access_denied&error_code=otp_expired");
    render(
      <ToastProvider>
        <LiveGate>
          <p>The app itself</p>
        </LiveGate>
      </ToastProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/expired/);
    expect(window.location.hash).toBe("");
  });
});
