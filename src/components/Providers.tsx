"use client";

import type { ReactNode } from "react";
import { RepositoryProvider } from "@/lib/data/client";
import { ToastProvider } from "@/components/ui/Toast";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <RepositoryProvider>
      <ToastProvider>{children}</ToastProvider>
    </RepositoryProvider>
  );
}
