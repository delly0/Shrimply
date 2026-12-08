"use client";

import { useState } from "react";
import Link from "next/link";
import type { ShrimpColor, Terrarium } from "@/lib/data/types";
import { ValidationError } from "@/lib/data";
import { useRepository } from "@/lib/data/client";
import { MAX_TANK_NAME, terrariumLabel } from "@/lib/data/terrariums";
import { Glass } from "@/components/ui/Glass";
import { Modal } from "@/components/ui/Modal";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { btnGhost, btnPrimary, inputCls } from "@/components/ui/styles";
import { ShrimpPicker } from "./ShrimpPicker";

/** The tank you're filling: choose your shrimp, close it whenever it feels full, visit the shelf. */
export function TankCard({ tank }: { tank: Terrarium }) {
  const repo = useRepository();
  const toast = useToast();
  const [closing, setClosing] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = async (color: ShrimpColor) => {
    try {
      await repo.setShrimpColor(tank.id, color);
    } catch {
      toast({ title: "Couldn't change the colour", body: "Nothing changed. Try again." });
    }
  };

  const close = async () => {
    setBusy(true);
    setError(null);
    try {
      const closed = await repo.closeTerrarium(name);
      setClosing(false);
      setName("");
      toast({
        title: `“${terrariumLabel(closed)}” is on the shelf`,
        body: "A fresh terrarium is ready whenever you are.",
      });
    } catch (e) {
      setError(
        e instanceof ValidationError
          ? (e.errors.name ?? "Check the name")
          : "Couldn't close it. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Glass as="section" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg">This terrarium</h2>
        <span className="font-hand text-fern text-2xl">{terrariumLabel(tank)}</span>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Your shrimp</p>
        <ShrimpPicker label="Your shrimp's colour" value={tank.shrimp.mine} onChange={choose} />
        <p className="text-forest/60 text-xs">Your partner chooses their own.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className={btnGhost} onClick={() => setClosing(true)}>
          Close this terrarium
        </button>
        <Link href="/shelf" className={btnGhost}>
          Our shelf
        </Link>
      </div>

      {closing && (
        <Modal title="Close this terrarium?" onClose={() => setClosing(false)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void close();
            }}
          >
            <p className="text-forest/80 text-sm">
              It goes on the shelf just as it is, and a fresh one starts. There&apos;s no rush;
              close it when it feels full.
            </p>
            <Field label="A name for it (optional)" htmlFor="tank-name" error={error ?? undefined}>
              <input
                id="tank-name"
                className={inputCls}
                value={name}
                maxLength={MAX_TANK_NAME + 10}
                placeholder="Summer 2026"
                onChange={(e) => setName(e.target.value)}
                data-autofocus
              />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnGhost} onClick={() => setClosing(false)}>
                Not yet
              </button>
              <button type="submit" className={btnPrimary} disabled={busy}>
                Close it
              </button>
            </div>
          </form>
        </Modal>
      )}
    </Glass>
  );
}
