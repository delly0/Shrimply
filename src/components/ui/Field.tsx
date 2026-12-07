import type { ReactNode } from "react";

/** A labelled form field with an optional hint and an inline error. */
export function Field({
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
