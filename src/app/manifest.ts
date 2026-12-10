import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Shrimply",
    short_name: "Shrimply",
    description: "A little world of our own.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#e9e6d7",
    theme_color: "#e9e6d7",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
