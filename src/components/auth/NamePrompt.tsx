"use client";

import { useState } from "react";
import { Glass } from "@/components/ui/Glass";
import { Field } from "@/components/ui/Field";
import { btnPrimary, inputCls } from "@/components/ui/styles";
import { MAX_NAME } from "@/lib/supabase/world";
import { Shrimp } from "@/components/world/Shrimp";

/** Asks once what to call you. Your partner sees this name, and it goes on the memories you keep. */
export function NamePrompt({ onSave }: { onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave(name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 py-8">
      <Shrimp mood="curious" className="animate-drift h-16 w-24" />
      <Glass as="section" className="w-full">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <h1 className="text-2xl">What should we call you?</h1>
          <Field
            label="Your name or nickname"
            htmlFor="display-name"
            error={error}
            hint="Your partner will see this, and it appears on the memories you keep."
          >
            <input
              id="display-name"
              data-autofocus
              className={inputCls}
              value={name}
              maxLength={MAX_NAME}
              autoComplete="nickname"
              onChange={(e) => setName(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "display-name-error" : undefined}
            />
          </Field>
          <button type="submit" className={btnPrimary} disabled={busy}>
            {busy ? "Saving…" : "That's me"}
          </button>
        </form>
      </Glass>
    </div>
  );
}
