"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { CATEGORIES, QUEST_LEVELS, STATUSES, xpFor } from "@/lib/data/adventures";
import { ValidationError } from "@/lib/data/errors";
import type { AdventureInput, AdventureStatus, QuestLevel } from "@/lib/data/types";
import { btnGhost, btnPrimary, inputCls } from "@/components/ui/styles";

interface Props {
  initial: AdventureInput;
  submitLabel: string;
  /** Completed items can be reopened; others can only move between wishlist and planned. */
  isCompleted: boolean;
  onSubmit: (input: AdventureInput) => Promise<void>;
  onCancel: () => void;
}

function Field({
  label,
  error,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-forest/60 text-xs">{hint}</p>}
      {error && (
        <p id={`${htmlFor}-error`} className="text-bark text-xs font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

export function AdventureForm({ initial, submitLabel, isCompleted, onSubmit, onCancel }: Props) {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const [values, setValues] = useState<AdventureInput>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const set = <K extends keyof AdventureInput>(key: K, value: AdventureInput[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const statuses = STATUSES.filter((s) => isCompleted || s.key !== "completed");
  const aria = (name: string) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${id(name)}-error` : undefined,
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await onSubmit(values);
    } catch (err) {
      if (err instanceof ValidationError) {
        setErrors(err.errors);
        requestAnimationFrame(() => {
          const first = Object.keys(err.errors)[0];
          formRef.current?.querySelector<HTMLElement>(`[id$="-${first}"]`)?.focus();
        });
      } else {
        setFormError("Something went wrong saving that. Please try again.");
      }
      setSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field label="What's the adventure?" htmlFor={id("title")} error={errors.title}>
        <input
          id={id("title")}
          data-autofocus
          className={inputCls}
          value={values.title}
          maxLength={120}
          onChange={(e) => set("title", e.target.value)}
          placeholder="Sunset picnic at the lookout"
          {...aria("title")}
        />
      </Field>

      <Field label="A little more detail" htmlFor={id("description")} error={errors.description}>
        <textarea
          id={id("description")}
          className={inputCls}
          rows={2}
          value={values.description}
          onChange={(e) => set("description", e.target.value)}
          {...aria("description")}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor={id("category")} error={errors.category}>
          <select
            id={id("category")}
            className={inputCls}
            value={values.category}
            onChange={(e) => set("category", e.target.value as AdventureInput["category"])}
            {...aria("category")}
          >
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status" htmlFor={id("status")} error={errors.status}>
          <select
            id={id("status")}
            className={inputCls}
            value={values.status}
            onChange={(e) => set("status", e.target.value as AdventureStatus)}
            {...aria("status")}
          >
            {statuses.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Where?" htmlFor={id("location")} error={errors.location}>
          <input
            id={id("location")}
            className={inputCls}
            value={values.location}
            onChange={(e) => set("location", e.target.value)}
            {...aria("location")}
          />
        </Field>
        <Field label="When? (optional)" htmlFor={id("proposedDate")} error={errors.proposedDate}>
          <input
            id={id("proposedDate")}
            type="date"
            className={inputCls}
            value={values.proposedDate ?? ""}
            onChange={(e) => set("proposedDate", e.target.value || null)}
            {...aria("proposedDate")}
          />
        </Field>
      </div>

      <Field label="Link (optional)" htmlFor={id("link")} error={errors.link}>
        <input
          id={id("link")}
          inputMode="url"
          className={inputCls}
          value={values.link}
          onChange={(e) => set("link", e.target.value)}
          placeholder="https://"
          {...aria("link")}
        />
      </Field>

      <Field
        label="Planning notes"
        htmlFor={id("notes")}
        error={errors.notes}
        hint="Bookings, what to bring, ideas."
      >
        <textarea
          id={id("notes")}
          className={inputCls}
          rows={2}
          value={values.notes}
          onChange={(e) => set("notes", e.target.value)}
          {...aria("notes")}
        />
      </Field>

      <fieldset className="border-forest/15 flex flex-col gap-2 rounded-2xl border p-3">
        <legend className="px-1 text-sm font-medium">
          Make it a quest? <span className="text-forest/60 font-normal">(optional)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {([null, ...QUEST_LEVELS.map((q) => q.key)] as (QuestLevel | null)[]).map((level) => {
            const meta = QUEST_LEVELS.find((q) => q.key === level);
            const selected = values.questLevel === level;
            return (
              <button
                key={level ?? "none"}
                type="button"
                aria-pressed={selected}
                onClick={() => set("questLevel", level)}
                className={`rounded-full border px-3 py-1.5 text-sm transition ${selected ? "border-forest bg-forest text-ivory" : "border-forest/20 hover:bg-water/50"}`}
              >
                {meta ? `${meta.label} · ${meta.xp} XP` : "Just an adventure"}
              </button>
            );
          })}
        </div>
        <p className="text-forest/60 text-xs">
          Earns {xpFor(values)} XP when you mark it done.
          {values.questLevel && ` ${QUEST_LEVELS.find((q) => q.key === values.questLevel)?.hint}.`}
        </p>
      </fieldset>

      {formError && (
        <p role="alert" className="text-bark text-sm font-medium">
          {formError}
        </p>
      )}

      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={btnPrimary} disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
