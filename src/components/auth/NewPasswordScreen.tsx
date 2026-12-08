"use client";

import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Glass } from "@/components/ui/Glass";
import { Field } from "@/components/ui/Field";
import { btnPrimary, inputCls } from "@/components/ui/styles";
import { Shrimp } from "@/components/world/Shrimp";
import { MIN_PASSWORD, passwordProblem, setNewPassword } from "@/lib/supabase/recovery";

/** Shown after following the link in a reset email. */
export function NewPasswordScreen({
  client,
  onDone,
}: {
  client: SupabaseClient;
  onDone: () => void;
}) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(password, again);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      await setNewPassword(client, password);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 py-8">
      <Shrimp mood="curious" className="animate-drift h-16 w-24" />
      <Glass as="section" className="w-full">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <h1 className="text-xl">Choose a new password</h1>
          <Field
            label="New password"
            htmlFor="new-password"
            hint={`At least ${MIN_PASSWORD} characters.`}
          >
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              className={inputCls}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-autofocus
            />
          </Field>
          <Field label="Once more" htmlFor="new-password-again">
            <input
              id="new-password-again"
              type="password"
              autoComplete="new-password"
              className={inputCls}
              value={again}
              onChange={(e) => setAgain(e.target.value)}
            />
          </Field>
          {error && (
            <p role="alert" className="text-bark text-sm font-medium">
              {error}
            </p>
          )}
          <button type="submit" className={btnPrimary} disabled={busy}>
            {busy ? "Saving…" : "Save and come in"}
          </button>
        </form>
      </Glass>
    </div>
  );
}
