"use client";

import { useId, useRef, useState } from "react";
import { ART_KEYS, MAX_PHOTOS, parseTagInput } from "@/lib/data/memories";
import { ValidationError } from "@/lib/data/errors";
import type { Adventure, Album, ArtKey, MemoryInput } from "@/lib/data/types";
import { PhotoError, readPhoto } from "@/lib/images";
import { Field } from "@/components/ui/Field";
import { btnGhost, btnPrimary, inputCls } from "@/components/ui/styles";
import { KEEPSAKES, keepsakeFor } from "@/lib/data/world";
import { SKETCH_KINDS } from "@/lib/data/sketch";
import { ART_LABELS, MemoryArt } from "./MemoryArt";
import { SketchArt } from "./SketchArt";
import { SketchPad } from "./SketchPad";

const NEW_ALBUM = "__new__";

interface Props {
  initial: MemoryInput;
  albums: Album[];
  /** Adventures a memory may link to (completed, plus the one already linked). */
  adventures: Adventure[];
  submitLabel: string;
  onSubmit: (input: MemoryInput, newAlbumName: string | null) => Promise<void>;
  onCancel: () => void;
}

export function MemoryForm({
  initial,
  albums,
  adventures,
  submitLabel,
  onSubmit,
  onCancel,
}: Props) {
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const [values, setValues] = useState<MemoryInput>(initial);
  const [tagText, setTagText] = useState(initial.tags.join(", "));
  const [albumChoice, setAlbumChoice] = useState<string>(initial.albumId ?? "");
  const [albumName, setAlbumName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const set = <K extends keyof MemoryInput>(key: K, value: MemoryInput[K]) =>
    setValues((v) => ({ ...v, [key]: value }));
  const aria = (name: string) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${id(name)}-error` : undefined,
  });

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setReading(true);
    setErrors((e) => ({ ...e, photos: "" }));
    try {
      const room = MAX_PHOTOS - values.photos.length;
      const read: string[] = [];
      for (const f of Array.from(files).slice(0, Math.max(room, 0))) read.push(await readPhoto(f));
      setValues((v) => ({ ...v, photos: [...v.photos, ...read].slice(0, MAX_PHOTOS) }));
      if (files.length > room)
        setErrors((e) => ({ ...e, photos: `Up to ${MAX_PHOTOS} photos per memory.` }));
    } catch (err) {
      const message = err instanceof PhotoError ? err.message : "That photo couldn't be read.";
      setErrors((e) => ({ ...e, photos: message }));
    } finally {
      setReading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    setErrors({});
    const creatingAlbum = albumChoice === NEW_ALBUM;
    const input: MemoryInput = {
      ...values,
      tags: parseTagInput(tagText),
      albumId: creatingAlbum || !albumChoice ? null : albumChoice,
    };
    try {
      await onSubmit(input, creatingAlbum ? albumName : null);
    } catch (err) {
      if (err instanceof ValidationError) {
        const mapped = { ...err.errors };
        if (mapped.name) {
          mapped.albumName = mapped.name;
          delete mapped.name;
        }
        setErrors(mapped);
        requestAnimationFrame(() => {
          const first = Object.keys(mapped)[0];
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
      <Field label="What happened?" htmlFor={id("title")} error={errors.title}>
        <input
          id={id("title")}
          data-autofocus
          className={inputCls}
          value={values.title}
          maxLength={80}
          onChange={(e) => set("title", e.target.value)}
          placeholder="Picnic by the river"
          {...aria("title")}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" htmlFor={id("date")} error={errors.date}>
          <input
            id={id("date")}
            type="date"
            className={inputCls}
            value={values.date}
            onChange={(e) => set("date", e.target.value)}
            {...aria("date")}
          />
        </Field>
        <Field label="Where? (optional)" htmlFor={id("location")} error={errors.location}>
          <input
            id={id("location")}
            className={inputCls}
            value={values.location}
            onChange={(e) => set("location", e.target.value)}
            {...aria("location")}
          />
        </Field>
      </div>

      <Field
        label="A short caption"
        htmlFor={id("caption")}
        error={errors.caption}
        hint="The line written under the photo."
      >
        <input
          id={id("caption")}
          className={inputCls}
          value={values.caption}
          maxLength={140}
          onChange={(e) => set("caption", e.target.value)}
          {...aria("caption")}
        />
      </Field>

      <Field label="Journal entry (optional)" htmlFor={id("body")} error={errors.body}>
        <textarea
          id={id("body")}
          className={inputCls}
          rows={4}
          value={values.body}
          onChange={(e) => set("body", e.target.value)}
          {...aria("body")}
        />
      </Field>

      <Field
        label="Photos (optional)"
        htmlFor={id("photos")}
        error={errors.photos}
        hint={`Up to ${MAX_PHOTOS}. They're shrunk and kept in this browser only.`}
      >
        <input
          id={id("photos")}
          type="file"
          accept="image/*"
          multiple
          disabled={reading || values.photos.length >= MAX_PHOTOS}
          onChange={(e) => {
            void addPhotos(e.target.files);
            e.target.value = "";
          }}
          className="text-sm"
          {...aria("photos")}
        />
      </Field>
      {reading && (
        <p className="text-forest/70 text-sm" role="status">
          Getting your photo ready…
        </p>
      )}
      {values.photos.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Chosen photos">
          {values.photos.map((src, i) => (
            <li key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`Chosen photo ${i + 1}`}
                className="size-16 rounded-lg object-cover"
              />
              <button
                type="button"
                aria-label={`Remove photo ${i + 1}`}
                onClick={() =>
                  set(
                    "photos",
                    values.photos.filter((_, j) => j !== i),
                  )
                }
                className="bg-forest text-ivory absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full text-xs"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {values.photos.length === 0 && (
        <fieldset className="border-forest/15 rounded-2xl border p-3">
          <legend className="px-1 text-sm font-medium">No photo? Pick a little picture</legend>
          <div className="flex flex-wrap gap-2">
            {ART_KEYS.map((k: ArtKey) => (
              <button
                key={k}
                type="button"
                aria-pressed={values.art === k}
                aria-label={ART_LABELS[k]}
                onClick={() => set("art", k)}
                className={`size-14 overflow-hidden rounded-lg border-2 ${values.art === k ? "border-forest" : "border-transparent opacity-80"}`}
              >
                <MemoryArt art={k} className="h-full w-full" />
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {drawing ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Draw it for the terrarium</p>
          <SketchPad
            initial={values.sketch ?? null}
            onCancel={() => setDrawing(false)}
            onDone={(sketch) => {
              set("sketch", sketch);
              setDrawing(false);
            }}
          />
        </div>
      ) : values.sketch ? (
        <div className="flex flex-col gap-2" data-testid="sketch-chosen">
          <p className="text-sm font-medium">In the terrarium</p>
          <div className="flex items-center gap-3">
            <SketchArt
              sketch={values.sketch}
              className="border-forest/20 bg-ivory/80 size-20 rounded-2xl border"
            />
            <div className="flex flex-col items-start gap-1">
              <p className="text-forest/80 text-sm">
                Your drawing (
                {SKETCH_KINDS.find((k) => k.kind === values.sketch?.kind)?.label.toLowerCase()})
              </p>
              <button type="button" className={btnGhost} onClick={() => setDrawing(true)}>
                Redraw
              </button>
              <button
                type="button"
                className="text-forest/70 text-sm underline"
                onClick={() => set("sketch", null)}
              >
                Use a preset instead
              </button>
            </div>
          </div>
          {errors.sketch && <p className="text-bark text-xs font-medium">{errors.sketch}</p>}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Field
            label="In the terrarium"
            htmlFor={id("keepsake")}
            error={errors.keepsake}
            hint={
              values.photos.length > 0
                ? "With a photo, this keepsake grows bigger."
                : "Add a photo and this keepsake grows bigger."
            }
          >
            <select
              id={id("keepsake")}
              className={inputCls}
              value={values.keepsake ?? ""}
              onChange={(e) => set("keepsake", (e.target.value || null) as MemoryInput["keepsake"])}
              {...aria("keepsake")}
            >
              <option value="">
                {values.art && values.photos.length === 0
                  ? `Pick for me (${KEEPSAKES.find((k) => k.kind === keepsakeFor({ id: "new", ...values }))?.label})`
                  : "Pick for me"}
              </option>
              {KEEPSAKES.map((k) => (
                <option key={k.kind} value={k.kind}>
                  {k.label}
                </option>
              ))}
            </select>
          </Field>
          <button
            type="button"
            className={`${btnGhost} self-start`}
            onClick={() => setDrawing(true)}
          >
            Draw your own instead
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Album" htmlFor={id("albumId")} error={errors.albumId}>
          <select
            id={id("albumId")}
            className={inputCls}
            value={albumChoice}
            onChange={(e) => setAlbumChoice(e.target.value)}
            {...aria("albumId")}
          >
            <option value="">No album</option>
            {albums.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
            <option value={NEW_ALBUM}>＋ New album…</option>
          </select>
        </Field>
        <Field label="From an adventure" htmlFor={id("adventureId")} error={errors.adventureId}>
          <select
            id={id("adventureId")}
            className={inputCls}
            value={values.adventureId ?? ""}
            onChange={(e) => set("adventureId", e.target.value || null)}
            {...aria("adventureId")}
          >
            <option value="">None</option>
            {adventures.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {albumChoice === NEW_ALBUM && (
        <Field label="New album name" htmlFor={id("albumName")} error={errors.albumName}>
          <input
            id={id("albumName")}
            className={inputCls}
            value={albumName}
            maxLength={40}
            onChange={(e) => setAlbumName(e.target.value)}
            {...aria("albumName")}
          />
        </Field>
      )}

      <Field
        label="Tags (optional)"
        htmlFor={id("tags")}
        error={errors.tags}
        hint="Separate with commas, e.g. cosy, food."
      >
        <input
          id={id("tags")}
          className={inputCls}
          value={tagText}
          onChange={(e) => setTagText(e.target.value)}
          {...aria("tags")}
        />
      </Field>

      {formError && (
        <p role="alert" className="text-bark text-sm font-medium">
          {formError}
        </p>
      )}

      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className={btnPrimary} disabled={saving || reading}>
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
