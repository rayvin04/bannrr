# Bannrr

Open-source, zero-database, client-first gamer banner & highlight studio.

Built for clean, dark, real-screenshot game cards—no neon bloat, no forced logins, and zero server uploads. All screenshots, video highlight clips, and drafts stay on your device in IndexedDB so refreshing never wipes your work.

## v1 — Steam Pro Suite
- **Zero-Login Live Lookup:** Paste a Steam profile URL, vanity name, SteamID64, or Friend Code.
- **Points Shop Cosmetics:** Loads equipped Steam avatar frames and profile avatars alongside Steam Level, Top Played Games, hours, and a scannable Friend Code QR.
- **Real Game Screenshot Backdrops:** Drop your own Steam screenshots or pick from curated dark backdrops in `public/backdrops/`.
- **5–15s Steam Recording MP4 Highlights:** Trim local gameplay clips right in the browser and export GPU-accelerated **MP4 (H.264 + AAC audio)** with a 1-click Mute toggle, or crisp **PNG** cards.
- **Private-Profile Overrides:** Missing public game stats? Edit your display name, tagline, status, and favorite games directly.
- **Auto-Saved Locally:** Every edit, screenshot, and clip auto-saves to browser IndexedDB with Undo/Redo and multiple saved card slots.

## Roadmap
- **v2:** Mobile Legends: Bang Bang (MLBB) standalone studio (LF Duo / 5-Man / Squad cards, original SVG role & rank emblems, client-side AI hero cutouts, Savage/Maniac MP4 highlights).
- **v3:** Optional Unified Gamer Passport + additional standalone game modules.

## Quick Start
```bash
npm install
cp .env.example .env.local
# Add your free STEAM_API_KEY to .env.local (optional — Demo Mode works without a key)
npm run dev
```

## License & Notices
Source code is MIT licensed (`LICENSE`). See `NOTICE.md` for publisher disclaimers and `/public/backdrops` exclusions.
