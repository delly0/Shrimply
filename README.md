# Somewhere

_A little world of our own._

A private, shared digital world for two: a living terrarium home screen with a tiny shrimp resident, and sections for Adventures, Memories, Quests, Little Notes and Collections. Also a frontend/full-stack portfolio project.

![Home screen](docs/screenshots/home-desktop.png)

<img src="docs/screenshots/home-mobile.png" alt="Mobile home screen" width="260" />

## Status: Milestone 1: foundation

Done:

- Next.js (App Router), TypeScript, Tailwind CSS v4
- Design system: palette, serif/sans/handwriting type, glass surfaces, motion tokens (`src/app/globals.css`)
- Responsive navigation: side rail on desktop, floating tab bar on mobile
- The little shrimp: layered SVG mascot with moods (`src/components/world/Shrimp.tsx`)
- Home terrarium: interactive SVG scene, swimming/hiding shrimp, bubbles, seasonal leaves, locked decorations as ghosts, hotspots that link to sections
- Reduced-motion support and keyboard-accessible links
- Section pages are placeholders for later milestones
- Vitest unit/component tests, Playwright e2e (desktop + mobile), GitHub Actions CI

Not yet: Supabase, auth, the section features themselves.

## Architecture: one seam for data

UI code depends only on `SomewhereRepository` (`src/lib/data/repository.ts`). Today `getRepository()` returns an in-memory sample implementation with fictional data. A Supabase implementation can later sit beside it, and **demo mode** is just choosing the sample repository at runtime, so the public portfolio demo never touches private data.

```
src/lib/data/   types, repository interface, sample data, getRepository()
src/components/ Nav, ui/, world/ (Shrimp, Terrarium, decorations)
src/app/        routes
tests/ e2e/     Vitest, Playwright
```

Note: this project uses a Next.js version with Cache Components enabled. Server components avoid reading the clock or randomness; all animation randomness lives in client effects.

## Develop

```bash
npm install
npm run dev          # http://localhost:3000
npm run lint && npm run typecheck && npm test
npx playwright install chromium && npm run test:e2e
```
