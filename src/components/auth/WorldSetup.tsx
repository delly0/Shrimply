"use client";

import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Glass } from "@/components/ui/Glass";
import { Field } from "@/components/ui/Field";
import { btnGhost, btnPrimary, inputCls } from "@/components/ui/styles";
import { createWorld, joinWorld } from "@/lib/supabase/world";

/** Shown once, to someone who has signed in but isn't in a world yet. */
export function WorldSetup({
  client,
  email,
  onDone,
  onSignOut,
}: {
  client: SupabaseClient;
  email: string;
  onDone: () => void;
  onSignOut: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-8">
      <div>
        <h1 className="text-4xl font-medium">Let&apos;s set up your world</h1>
        <p className="font-hand text-fern mt-1 text-2xl">Signed in as {email}</p>
      </div>
      {error && (
        <p
          role="alert"
          className="border-terracotta/40 bg-terracotta/15 rounded-2xl border p-4 text-sm"
        >
          {error}
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <Glass as="section" className="flex flex-col gap-3">
          <h2 className="text-xl">Start our world</h2>
          <p className="text-forest/80 text-sm">
            You&apos;re first here. You&apos;ll get an invite code to share with your partner.
          </p>
          <button
            type="button"
            className={`${btnPrimary} mt-auto`}
            disabled={busy}
            onClick={() => run(() => createWorld(client))}
          >
            Start our world
          </button>
        </Glass>
        <Glass as="section">
          <form
            className="flex h-full flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => joinWorld(client, code));
            }}
          >
            <h2 className="text-xl">Join my partner</h2>
            <Field label="Invite code" htmlFor="invite-code">
              <input
                id="invite-code"
                className={inputCls}
                value={code}
                autoCapitalize="none"
                autoComplete="off"
                onChange={(e) => setCode(e.target.value)}
              />
            </Field>
            <button type="submit" className={`${btnPrimary} mt-auto`} disabled={busy}>
              Join
            </button>
          </form>
        </Glass>
      </div>
      <button type="button" className={`${btnGhost} self-start`} onClick={onSignOut}>
        Sign out
      </button>
    </div>
  );
}
