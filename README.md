# Shrimply

_A little world of our own._

A private, shared digital world for two: a living terrarium home screen with a tiny shrimp resident, and sections for Adventures, Memories, Little Notes and Collections. Also a frontend/full-stack portfolio project.

![Home screen](docs/screenshots/home-desktop.png)

<img src="docs/screenshots/home-mobile.png" alt="Mobile home screen" width="260" />

## Status

**Milestone 1: foundation.** Next.js, TypeScript and Tailwind; the colour and type system; responsive navigation; the shrimp mascot; the home terrarium.

**Milestone 2: Adventures.** One list for everything you want to do together: date ideas, places, things to watch.

- Wishlist, planned and completed states, categories, search and filters
- Add, edit and remove, with validation and clear errors
- "Little ideas" that prefill the form
- Marking something done lands it on a monthly timeline and offers to keep a memory of it

<img src="docs/screenshots/adventures-desktop.png" alt="Adventures" width="640" />

**Milestone 3: Memories.** A personal scrapbook rather than a photo grid.

- Tilted polaroid cards with captions, dates, locations, longer journal entries, tags and up to four photos
- Photo-less memories get a small illustration, so every card feels finished
- Themed albums (create, filter, delete without losing memories), tag chips and search
- Scrapbook and month-by-month timeline views, plus a detail view with a photo strip
- Linked to adventures: "Keep a memory" after marking something done, from a completed card, or from the timeline, prefilled from the adventure
- Photos are shrunk in the browser and stay in that visitor's local storage; the app says so if storage is full

<img src="docs/screenshots/memories-desktop.png" alt="Memories scrapbook" width="640" />

**Milestone 3b: memories grow the terrarium.** There are no points. Every kept memory adds a keepsake to the home terrarium (an object picked from its artwork, or chosen by you), and a memory with a photo grows a bigger one. Keepsakes link back to their memory, and the home card gently notes how many memories are still waiting for a photo.

Not yet: Supabase, auth, real photo uploads, maps, surprise mode, Little Notes, Collections.

## Architecture: one seam for data

UI code depends only on `ShrimplyRepository` (`src/lib/data/repository.ts`). Adventures, memories and albums are the only stored state. The terrarium's keepsakes, progress, summaries and activity are all **derived** from them, so nothing can drift out of sync, and a real backend can do the same in one transaction.

Today the repository is an in-memory store that **starts empty**: no made-up content ships in the app. In the browser it saves to `localStorage`, so data lives on that device only and nothing is sent to a server. Real, shared accounts (Supabase and login) are next, so two people can see the same world; a Supabase repository will sit beside this one behind the same interface.

Fictional fixture data exists only for tests (`tests/fixtures.ts`): unit tests use it directly, and browser tests seed localStorage with it.

```
src/lib/data/   types, rules (validation, keepsakes), repository interface, memory store, empty local repository
src/components/ adventures/, memories/, world/ (Shrimp, Terrarium), ui/, Nav
src/app/        routes
tests/ e2e/     fixtures; Vitest (rules, store, components), Playwright (desktop + mobile)
```

Note: this project uses a Next.js version with Cache Components enabled. Server components avoid reading the clock or randomness; browser-only logic (dates, randomness, storage) lives in client components and event handlers.

## Develop

```bash
npm install
npm run dev          # http://localhost:3000
npm run lint && npm run typecheck && npm test
npx playwright install chromium && npm run test:e2e
```
