import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/figtree";
import "@fontsource-variable/caveat";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { RegisterServiceWorker } from "@/components/RegisterServiceWorker";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  title: { default: "Shrimply", template: "%s · Shrimply" },
  description: "A little world of our own.",
  applicationName: "Shrimply",
  appleWebApp: { capable: true, title: "Shrimply", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#e9e6d7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="antialiased">
      <body className="flex min-h-dvh flex-col md:flex-row">
        <a
          href="#main"
          className="focus:bg-ivory sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <RegisterServiceWorker />
        <Providers>
          <Nav />
          <main id="main" className="flex-1 px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-10">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}
