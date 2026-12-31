# Third-Party Notices & Asset Exclusions

Bannrr's source code and original vector graphics are licensed under the MIT License (`LICENSE`).

## Trademarks & Non-Affiliation
- **Bannrr** is an independent, non-commercial open-source utility and is **not affiliated with, endorsed, sponsored, or approved by** Valve Corporation (Steam), Warner Bros. Interactive Entertainment, Rocksteady Studios, LEGO Group, TT Games, Lucasfilm, Moonton (Mobile Legends: Bang Bang), or any other game publisher.
- All game titles, logos, character likenesses, Steam Points Shop cosmetics, and official CDN images remain the exclusive intellectual property of their respective owners and are **not** covered by the MIT License.

## `/public/backdrops` Exclusion
- The sample gameplay screenshots placed in `/public/backdrops` are user-captured personal gameplay screenshots included strictly for non-commercial preview/showcase purposes and are **excluded** from the MIT License.
- Anyone forking or self-hosting Bannrr can freely replace the files in `/public/backdrops` with their own gameplay screenshots or original imagery.

## Steam Web API Compliance
- Bannrr reads **public** Steam profile data exclusively via Valve's official Steam Web API (`api.steampowered.com`) routed through a stateless server route handler so API keys are never exposed to browsers.
- Bannrr stores zero user profiles, screenshots, or video clips on any server or database. All user media processing and persistence happen locally in the user's browser (IndexedDB).
