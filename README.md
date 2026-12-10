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

**Milestone 3b: memories grow the terrarium.** There are no points. Every kept memory adds a keepsake to the home terrarium (an object picked from its artwork, or chosen by you), and a memory with a photo grows a bigger one. Keepsakes link back to their memory, and the home card just counts them. There are no photo prompts.

**Milestone 9: lists of ideas.** Adventures now sit in three lists: Date ideas, Watch together and Places, each with categories that suit it (watching has Film, Series, Documentary and Anime; places has Culture). Switch lists with the tabs, and the status and category filters follow the list you're in. The add form opens on the list you're looking at, and small suggestions are shown per list. Marking an idea done works the same in every list (a watched film can become a memory and a keepsake). Migration 0006 keeps earlier ideas as date ideas.

**Milestone 10: password reset.** "Forgot your password?" on the sign-in screen emails a link. Following it opens a "Choose a new password" screen (8+ characters, typed twice) and then the app. Expired or used links show a plain message on the sign-in screen. No SQL needed, but the site URL must be in Supabase's Redirect URLs.

**Milestone 11: Little Notes.** Leave a short note (up to 500 characters) for each other. A note from your partner stays folded until you open it, and the writer sees "opened" once you have. Nothing counts or flags unread notes anywhere, and you can take back your own. Run migration 0007 for shared worlds.

**Milestone 12: Collections.** Start a collection (favourite cafes, songs, walks) and add things to it, each with an optional note and who added it. Both of you can add to or remove from any collection. Names are unique per world. Run migration 0008 for shared worlds.

**Milestone 13: Calendar.** A month view (Monday first) reached from the Calendar button on Adventures. Planned ideas show on their hoped-for day, finished ones and memories on the day they happened; tap a day to see and open them. It never sends or shows reminders. No SQL needed.

**Milestone 14: seasons and time of day.** The terrarium follows the real season and light on your device's clock: autumn leaves, spring petals, winter snow, and a dusky tint with soft fireflies at night. Seasons flip for the southern hemisphere, guessed from the device time zone. A closed terrarium on the shelf stays as it was the day it was closed, in daylight. Motion respects reduced-motion settings. No SQL needed.

**Milestone 15: install as an app.** A web app manifest, shrimp icons (including a maskable one, made by `node scripts/make-icons.mjs`) and an apple touch icon let you add Shrimply to your home screen. A tiny service worker (`public/sw.js`, production only) keeps the app's own built files and shows a friendly offline page. It never stores pages or data, and there are no push notifications. No SQL needed.

**Milestone 16: memories in collections.** A collection item can point at one of your memories. The item links to it, and the memory's detail shows which collections it is in. Deleting a memory only unlinks the item. Run migration 0009 for shared worlds.

**Milestone 8: drawings that move.** A drawing marked as a plant sways gently, an animal wanders slowly back and forth along the ground (turning at each end, and never past the glass), and an item stays put. Each one starts at a different point in its cycle. Everything holds still while you arrange, and when your device asks for reduced motion. No new SQL for this step.

**Milestone 7: draw your own keepsake.** When you keep a memory you can pick a preset design or draw your own on a small pad (ten colours, three brushes, undo, clear). A drawing replaces the preset in the terrarium and stands in for the picture on the memory card when there's no photo. You mark it as an item, an animal or a plant; this decides how it moves. Drawings are validated in the app and again by the database (migration 0005).

**Milestone 6: shelves of terrariums.** You fill one terrarium at a time and close it whenever it feels full (there is no timer and no prompt, so a slow few months just leaves it open). A closed terrarium goes on the shelf (`/shelf`) exactly as it was, and a fresh one starts. There are two shrimp, one each, and you each choose your own colour per terrarium; a new tank starts with the colours from the last one. Memories belong to the tank they were kept in (migration 0004 assigns existing ones to your first tank).

**Milestone 5: arranging the terrarium.** Press Arrange on the home terrarium, then drag a keepsake (or focus it and use the arrow keys) to place it; further back is smaller and higher. Positions are saved per memory (`terrarium_x/y`, migration 0003), both of you see moves live, and Put them back returns everything to automatic placement.

**Milestone 4: shared accounts.** Sign in, start or join a world with an invite code, choose a display name, and share everything live; memories show who kept them. Photos are stored privately per world.

Not yet: password reset, photo prompts, maps, surprise mode, Little Notes, Collections.

## Architecture: one seam for data

UI code depends only on `ShrimplyRepository` (`src/lib/data/repository.ts`). Adventures, memories and albums are the only stored state. The terrarium's keepsakes, progress, summaries and activity are all **derived** from them, so nothing can drift out of sync, and a real backend can do the same in one transaction.

There are two repositories behind that interface:

- **Local** (default; used when Supabase isn't configured, in development and in tests): an in-memory store that starts empty and saves to `localStorage`, so data lives on that device only.
- **Supabase** (used when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set): people sign in, one of them starts a world and the other joins with an invite code, and the world's adventures, memories, albums and photos live in Postgres and private Storage. Privacy is enforced in the database with row-level security, and changes arrive for both people through Realtime. Setup steps are in [`supabase/README.md`](supabase/README.md).

Fictional fixture data exists only for tests (`tests/fixtures.ts`): unit tests use it directly, and browser tests seed localStorage with it. The SQL migration is tested on an embedded Postgres (PGlite), including that one world can never read or write another's data.

```
src/lib/data/   types, rules (validation, keepsakes), repository interface, memory store, empty local repository, Supabase repository
src/components/ adventures/, memories/, auth/, world/ (Shrimp, Terrarium), ui/, Nav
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
