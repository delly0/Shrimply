"use client";

import { useState } from "react";
import { Glass } from "@/components/ui/Glass";
import { btnGhost, inputCls } from "@/components/ui/styles";
import { MAX_NAME } from "@/lib/supabase/world";
import { useSession } from "./session";

/** On the home screen: who's here, your name, and how to bring your partner in. */
export function AccountCard() {
  const session = useSession();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [nameError, setNameError] = useState("");
  const [saving, setSaving] = useState(false);
  if (!session) return null;
  const { world, email, signOut, setName } = session;
  const waiting = world.memberCount < 2;
  const partner = world.members.find((m) => m.userId !== world.myId);

  async function copy() {
    try {
      await navigator.clipboard.writeText(world.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the code is on screen to copy by hand.
    }
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNameError("");
    try {
      await setName(draft);
      setEditing(false);
    } catch (err) {
      setNameError(err instanceof Error ? err.message : "Couldn't save that name.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Glass as="section" className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
      <div className="flex-1">
        {waiting ? (
          <p>
            Waiting for your partner. Share this invite code:{" "}
            <code data-testid="invite-code" className="bg-sage/40 rounded px-2 py-0.5 font-mono">
              {world.inviteCode}
            </code>
          </p>
        ) : (
          <p>
            You and <strong>{partner?.name ?? "your partner"}</strong> are in this world, and
            changes show up for each other.
          </p>
        )}
        {editing ? (
          <form onSubmit={saveName} className="mt-2 flex flex-wrap items-start gap-2" noValidate>
            <div>
              <label htmlFor="rename" className="sr-only">
                Your name
              </label>
              <input
                id="rename"
                data-autofocus
                className={`${inputCls} max-w-56`}
                value={draft}
                maxLength={MAX_NAME}
                onChange={(e) => setDraft(e.target.value)}
                aria-invalid={nameError ? true : undefined}
                aria-describedby={nameError ? "rename-error" : undefined}
              />
              {nameError && (
                <p id="rename-error" role="alert" className="text-bark mt-1 text-xs font-medium">
                  {nameError}
                </p>
              )}
            </div>
            <button type="submit" className={btnGhost} disabled={saving}>
              Save
            </button>
            <button type="button" className={btnGhost} onClick={() => setEditing(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <p className="text-forest/60 mt-1">
            You&apos;re <strong>{world.myName}</strong> · {email}{" "}
            <button
              type="button"
              className="text-fern underline underline-offset-2"
              onClick={() => {
                setDraft(world.myName ?? "");
                setNameError("");
                setEditing(true);
              }}
            >
              Change name
            </button>
          </p>
        )}
      </div>
      {waiting && (
        <button type="button" className={btnGhost} onClick={copy}>
          {copied ? "Copied" : "Copy code"}
        </button>
      )}
      <button type="button" className={btnGhost} onClick={() => void signOut()}>
        Sign out
      </button>
    </Glass>
  );
}
