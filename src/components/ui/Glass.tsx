import type { ReactNode } from "react";

/** A soft translucent panel; the base surface for cards across the app. */
export function Glass({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
}) {
  return (
    <Tag
      className={`bg-ivory/60 shadow-glass rounded-[1.75rem] border border-white/50 p-5 backdrop-blur-sm ${className}`}
    >
      {children}
    </Tag>
  );
}
