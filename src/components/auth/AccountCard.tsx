"use client";

import { useState } from "react";
import { Glass } from "@/components/ui/Glass";
import { btnGhost } from "@/components/ui/styles";
import { useSession } from "./session";

/** On the home screen: who's signed in, and how to bring your partner in. */
export function AccountCard() {
  const session = useSession();
  const [copied, setCopied] = useState(false);
  if (!session) return null;
  const { world, email, signOut } = session;
  const waiting = world.memberCount < 2;

  async function copy() {
    try {
      await navigator.clipboard.writeText(world.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the code is on screen to copy by hand.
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
          <p>Both of you are in this world, and changes show up for each other.</p>
        )}
        <p className="text-forest/60 mt-1">Signed in as {email}</p>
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
