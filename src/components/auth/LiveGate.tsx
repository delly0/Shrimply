"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session as AuthSession } from "@supabase/supabase-js";
import { RepositoryProvider } from "@/lib/data/client";
import { createSupabaseRepository } from "@/lib/data/supabase";
import { getSupabase } from "@/lib/supabase/client";
import { loadWorld, setDisplayName, type WorldInfo } from "@/lib/supabase/world";
import { AuthScreen } from "./AuthScreen";
import { NewPasswordScreen } from "./NewPasswordScreen";
import { parseAuthLink } from "@/lib/supabase/recovery";
import { NamePrompt } from "./NamePrompt";
import { SessionProvider } from "./session";
import { WorldSetup } from "./WorldSetup";

const Quiet = ({ children }: { children: ReactNode }) => (
  <p className="text-forest/70 py-10 text-center" role="status">
    {children}
  </p>
);

/**
 * Wraps the app when Supabase is configured: sign in, then make or join a world, then
 * the app itself runs on that world's shared data.
 */
export function LiveGate({ children }: { children: ReactNode }) {
  const client = getSupabase()!;
  // undefined = still checking; null = signed out
  const [auth, setAuth] = useState<AuthSession | null | undefined>(undefined);
  // undefined = still loading; null = no world yet
  const [world, setWorld] = useState<WorldInfo | null | undefined>(undefined);
  const [loadError, setLoadError] = useState("");
  // Following the link in a reset email lands here with a short-lived session in the address.
  const [checkingLink, setCheckingLink] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [linkError, setLinkError] = useState("");

  useEffect(() => {
    const link = parseAuthLink(window.location.hash);
    if (!link) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nothing to handle; start up
      setCheckingLink(false);
      return;
    }
    // Take the tokens out of the address bar either way.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (link.kind === "error") {
      setLinkError(link.message);
      setCheckingLink(false);
      return;
    }
    void client.auth
      .setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
      .then(({ error }) => {
        if (error) setLinkError("That link didn't work. Ask for a new one.");
        else setRecovering(true);
      })
      .catch(() => setLinkError("We couldn't reach the server. Try the link again."))
      .finally(() => setCheckingLink(false));
  }, [client]);

  useEffect(() => {
    let alive = true;
    client.auth.getSession().then(({ data }) => alive && setAuth(data.session));
    const { data } = client.auth.onAuthStateChange((_event, session) => setAuth(session));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  const userId = auth?.user.id;
  const refreshWorld = useCallback(async () => {
    try {
      setLoadError("");
      if (userId) setWorld(await loadWorld(client, userId));
    } catch {
      setLoadError("We couldn't load your world. Check your connection and try again.");
    }
  }, [client, userId]);

  useEffect(() => {
    if (!userId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data when the person signs in
    void refreshWorld();
  }, [userId, refreshWorld]);

  const worldId = world?.id;
  const repository = useMemo(
    () => (worldId && userId ? createSupabaseRepository(client, worldId, userId) : null),
    [client, worldId, userId],
  );

  const signOut = useCallback(async () => {
    await client.auth.signOut();
    setWorld(undefined);
  }, [client]);

  if (checkingLink || auth === undefined) return <Quiet>Opening our world…</Quiet>;
  if (auth === null) return <AuthScreen client={client} linkError={linkError} />;
  if (recovering) return <NewPasswordScreen client={client} onDone={() => setRecovering(false)} />;
  if (loadError)
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <p role="alert">{loadError}</p>
        <button type="button" className="underline" onClick={() => void refreshWorld()}>
          Try again
        </button>
      </div>
    );
  if (world === undefined) return <Quiet>Opening our world…</Quiet>;
  if (world === null || !repository)
    return (
      <WorldSetup
        client={client}
        email={auth.user.email ?? "you"}
        onDone={() => void refreshWorld()}
        onSignOut={() => void signOut()}
      />
    );

  const setName = async (raw: string) => {
    const name = await setDisplayName(client, auth.user.id, raw);
    await refreshWorld();
    return name;
  };

  if (!world.myName) return <NamePrompt onSave={async (n) => void (await setName(n))} />;

  return (
    <SessionProvider value={{ email: auth.user.email ?? "you", world, signOut, setName }}>
      <RepositoryProvider repository={repository}>{children}</RepositoryProvider>
    </SessionProvider>
  );
}
