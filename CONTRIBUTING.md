# Contributing to Bannrr

Thanks for helping make **Bannrr** better! Bannrr is an open-source, zero-database, client-first gamer banner and highlight studio.

## Core Principles
1. **Zero Database & Client-Side Media:** All screenshots, cutouts, and gameplay video clips stay locally in the user's browser (IndexedDB). Never add server-side media storage.
2. **Strict Publisher IP & ToS Compliance:**
   - Never scrape unauthorized third-party top-up or private profile endpoints.
   - Never commit ripped copyrighted game icons, splash arts, or wiki images under the MIT license. Ship **original open-source SVGs** or let users supply their own local screenshots.
   - Route official game APIs that require API keys or lack CORS headers through stateless Next.js route handlers under `src/app/api/`.
3. **Restrained Editorial UI:** Favor preset-first layouts, real gameplay screenshots, crisp typography, and plain sentence-case labels over walls of sliders or noisy neon effects.

## Adding a Standalone Game Module
Create a new folder under `src/games/<game-id>/` containing:
- `types.ts` — Strongly typed card config & defaults
- `renderer.ts` — Pure HTML5 Canvas 2D renderer reusing `src/core/canvas/primitives.ts`
- `<Game>Editor.tsx` — Straight-to-the-point 3-tab editor tailored to that game's community
- `<Game>Stage.tsx` — Live preview wired to the shared export pipeline (`src/core/video/mp4Exporter.ts` & `src/core/export/download.ts`)

## Local Development
```bash
npm install
cp .env.example .env.local
npm run typecheck
npm run dev
```
