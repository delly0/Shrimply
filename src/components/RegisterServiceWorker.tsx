"use client";

import { useEffect } from "react";

/** Registers the service worker on the live site only, so local development never caches. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Not installable here; the app works the same without it.
    });
  }, []);
  return null;
}
