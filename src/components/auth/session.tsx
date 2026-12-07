"use client";

import { createContext, useContext } from "react";
import type { WorldInfo } from "@/lib/supabase/world";

export interface Session {
  email: string;
  world: WorldInfo;
  signOut: () => Promise<void>;
  /** Changes your display name; returns the cleaned name. */
  setName: (name: string) => Promise<string>;
}

const SessionContext = createContext<Session | null>(null);
export const SessionProvider = SessionContext.Provider;

/** The signed-in person and their world; null when the app is running on-device. */
export function useSession(): Session | null {
  return useContext(SessionContext);
}
