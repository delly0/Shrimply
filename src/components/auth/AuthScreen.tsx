"use client";

import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Glass } from "@/components/ui/Glass";
import { Field } from "@/components/ui/Field";
import { btnPrimary, inputCls } from "@/components/ui/styles";
import { Shrimp } from "@/components/world/Shrimp";

type Mode = "signin" | "signup";

/** Shown before anyone is signed in. */
export function AuthScreen({ client }: { client: SupabaseClient }) {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!email.trim() || !password) return setError("Enter your email and password");
    if (mode === "signup" && password.length < 8) return setError("Use at least 8 characters");
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setError(error.message);
      } else {
        const { data, error } = await client.auth.signUp({ email: email.trim(), password });
        if (error) setError(error.message);
        else if (!data.session) {
          setNotice("Almost there. Check your email for a link to confirm, then sign in.");
          setMode("signin");
        }
      }
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 py-8">
      <Shrimp mood="happy" className="animate-drift h-16 w-24" />
      <div className="text-center">
        <h1 className="text-4xl font-medium">Shrimply</h1>
        <p className="font-hand text-fern mt-1 text-2xl">A little world of our own.</p>
      </div>
      <Glass as="section" className="w-full">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <h2 className="text-xl">{mode === "signin" ? "Welcome back" : "Make your account"}</h2>
          <Field label="Email" htmlFor="auth-email">
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              className={inputCls}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field
            label="Password"
            htmlFor="auth-password"
            hint={mode === "signup" ? "At least 8 characters." : undefined}
          >
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              className={inputCls}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {error && (
            <p role="alert" className="text-bark text-sm font-medium">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-fern text-sm font-medium">
              {notice}
            </p>
          )}
          <button type="submit" className={btnPrimary} disabled={busy}>
            {busy ? "One moment…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
          <button
            type="button"
            className="text-fern text-sm underline underline-offset-2"
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError("");
              setNotice("");
            }}
          >
            {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        </form>
      </Glass>
    </div>
  );
}
