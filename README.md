# Bannrr

Open-source, zero-database, client-first gamer banner & MP4 highlight studio for **Steam** and **Mobile Legends: Bang Bang (MLBB)**.

Live at **[bannrr.r4yv.tech](https://bannrr.r4yv.tech)** — zero login, zero server media uploads, and IndexedDB autosave so refreshing never wipes your card.

## Features

### Steam Studio
- **Live Zero-Login Lookup:** Paste a Steam URL, vanity name, SteamID64, or Friend Code.
- **Profile-First Layouts:** Cinema, Full Banner, Poster, and Collector modes across `16:9`, `4:5`, `9:16`, and `1:1`.
- **Flexible Highlights & Stats:** Spotlight (pick any owned/recent game), Top 3, Recent, or Custom showcase, plus reorderable stats (Games, Playtime, Level, Joined, Badges, Friends) and Points Shop avatar frames.
- **Live GitHub README & OBS Embed:** Auto-updating SVG endpoint at `/api/card?q=<steam-id>&accent=brass` (add `&bg=transparent` for OBS Browser Sources).

### Mobile Legends: Bang Bang (MLBB) Studio
- **3 Purpose-Built Modes:** Solo **Passport** (`LF Duo`, `LF 5-Man`, `LF Trio`, `Open RG`, `MCL`), **Highlight** (`SAVAGE`, `MANIAC`, `WIPE OUT`, `MVP` 16:9 & 9:16 Reels), and **Squad** (Duo / Trio / 5-Man team roster cards).
- **Original MIT Emblems:** Custom geometric vector role icons (`Roam`, `Jungler`, `Gold`, `Mid`, `EXP`, `Fill`) and rank crests (`Warrior` → `Mythical Immortal`) — zero scraped wiki or publisher assets.
- **On-Device AI Hero Cutout:** Upload a transparent hero PNG or any in-game hero screenshot and click **Remove BG** (lazy-loaded client-side `@imgly/background-removal`) with scale, offset, flip, and shadow controls.
- **1-Click LF Post Caption:** Copies a ready-to-paste Facebook / Discord / Reddit LF caption with IGN, `UID (Zone)`, Rank & Stars, Roles, and Win Rate.

### Shared Studio Engine
- **Editable PNGs & 60 FPS GPU MP4 Export:** Export PNGs with embedded scene metadata (drop an exported `.png` back onto the canvas to resume editing) or trim 5–15s local MP4/WebM gameplay clips with WebCodecs + Mediabunny (H.264 + AAC).
- **Drag-and-Drop & Shortcuts:** Drop images, Editable PNGs, or gameplay clips onto the stage. Use `Ctrl+K` for the command palette, `F` for fullscreen, `Space` for play/pause, `M` for mute, and `Ctrl+Z/Y` for Undo/Redo.
- **Private & Local-First:** Drafts, saved snapshots, and media blobs stay in your browser's IndexedDB with automatic orphan blob cleanup.

## Quick Start

```bash
npm install
cp .env.example .env.local
# Optional: add STEAM_API_KEY (free at steamcommunity.com/dev/apikey)
# Demo Mode & MLBB Studio work without an API key
npm run dev:vinext
```

### Deploy to Cloudflare Workers

```bash
npm run build:vinext
npm run deploy:vinext
```

## License & Notices

Source code and original vector icons are licensed under the **MIT License** (`LICENSE`). See [`NOTICE.md`](./NOTICE.md) for third-party trademark disclaimers and `/public/backdrops` + `/public/icons` exclusions.
