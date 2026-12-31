# MLBB Standalone Studio (Game Module #2)

Bannrr's standalone **Mobile Legends: Bang Bang** studio built on top of `src/core/`:

- **3 Layouts:** Solo **Passport** (LF Duo / 5-Man), **Highlight** (Savage / Maniac / MVP 16:9 & 9:16 Reels), and **Squad** (Duo / Trio / 5-Man roster cards)
- **Original MIT Vector Emblems:** Geometric role icons (Roam, Jungler, Gold, Mid, EXP, Fill) and metallic rank crests (Warrior → Mythical Immortal) with zero scraped publisher assets
- **Client-Side Hero Cutout:** Transparent hero PNG upload + lazy-loaded on-device AI background removal (`@imgly/background-removal`) with scale, offset, flip, and shadow controls
- **Zero-Database Persistence & Exports:** IndexedDB autosave, Undo/Redo, Saved Cards, `#m=` shareable links, Editable PNGs, 30/60 FPS MP4 clip exports, and 1-click Facebook/Discord LF captions
