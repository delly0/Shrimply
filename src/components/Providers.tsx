"use client";

import type { ReactNode } from "react";
import { RepositoryProvider } from "@/lib/data/client";
import { supabaseConfigured } from "@/lib/supabase/client";
import { LiveGate } from "@/components/auth/LiveGate";
import { ToastProvider } from "@/components/ui/Toast";

/**
 * With Supabase configured, people sign in and share a world. Without it (local
 * development, tests) the app runs on this device only.
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      {supabaseConfigured ? (
        <LiveGate>{children}</LiveGate>
      ) : (
        <RepositoryProvider>{children}</RepositoryProvider>
      )}
    </ToastProvider>
  );
}
