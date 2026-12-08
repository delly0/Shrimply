import type { SupabaseClient } from "@supabase/supabase-js";

export const MIN_PASSWORD = 8;

export type AuthLink =
  | { kind: "recovery"; accessToken: string; refreshToken: string }
  | { kind: "error"; message: string }
  | null;

/**
 * What the address bar says after someone follows a link in an email. Supabase puts the
 * result after a "#": either a short-lived session to choose a new password with, or an error.
 */
export function parseAuthLink(hash: string): AuthLink {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (params.get("error") || params.get("error_code")) {
    const code = params.get("error_code");
    return {
      kind: "error",
      message:
        code === "otp_expired"
          ? "That link has expired or was already used. Ask for a new one."
          : "That link didn't work. Ask for a new one.",
    };
  }
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (params.get("type") === "recovery" && accessToken && refreshToken)
    return { kind: "recovery", accessToken, refreshToken };
  return null;
}

const readable = (message: string) =>
  /rate limit|too many|seconds/i.test(message)
    ? "Too many emails just now. Wait a few minutes and try again."
    : message;

/** Emails a link to choose a new password. It says the same thing whether or not the email has an account. */
export async function requestPasswordReset(
  client: SupabaseClient,
  email: string,
  redirectTo: string,
): Promise<void> {
  const clean = email.trim();
  if (!/^\S+@\S+\.\S+$/.test(clean)) throw new Error("Enter the email you signed up with");
  const { error } = await client.auth.resetPasswordForEmail(clean, { redirectTo });
  if (error) throw new Error(readable(error.message));
}

/** Checks a new password pair; returns a message when it's not good enough. */
export function passwordProblem(password: string, again: string): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters`;
  if (password !== again) return "Those two don't match";
  return null;
}

export async function setNewPassword(client: SupabaseClient, password: string): Promise<void> {
  if (password.length < MIN_PASSWORD) throw new Error(`Use at least ${MIN_PASSWORD} characters`);
  const { error } = await client.auth.updateUser({ password });
  if (error) throw new Error(readable(error.message));
}
