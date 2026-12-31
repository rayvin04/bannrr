import { NextRequest, NextResponse } from 'next/server';
import { parseSteamQuery, steamId64ToFriendCode } from '@/games/steam/api';
import type { SteamEquippedCosmetics, SteamGameItem, SteamProfileData } from '@/games/steam/types';

export const runtime = 'nodejs';

const STEAM_API_BASE = 'https://api.steampowered.com';
const STEAM_ITEMS_CDN = 'https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/';

// Lightweight per-instance IP sliding-window rate limiter (protects Steam API daily quota)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 24;
const ipHits = new Map<string, number[]>();

function isRateLimited(req: NextRequest): boolean {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local';
  const now = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 500) {
    for (const [k, v] of ipHits) {
      if (v.every((ts) => now - ts >= RATE_WINDOW_MS)) ipHits.delete(k);
    }
  }
  return false;
}

function normalizeSteamAssetUrl(path?: string): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path.replace(/^http:\/\//i, 'https://');
  }
  return `${STEAM_ITEMS_CDN}${path.replace(/^\/+/, '')}`;
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 120 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest) {
  if (isRateLimited(req)) {
    return NextResponse.json(
      { ok: false, code: 'UPSTREAM_ERROR', message: 'Too many requests · Wait a moment' },
      { status: 429, headers: { 'Retry-After': '30' } }
    );
  }

  const apiKey = process.env.STEAM_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        ok: false,
        code: 'MISSING_API_KEY',
        message: 'STEAM_API_KEY missing in .env.local',
      },
      { status: 503 }
    );
  }

  const rawQuery = req.nextUrl.searchParams.get('q') ?? '';
  const parsed = parseSteamQuery(rawQuery);
  if (!parsed) {
    return NextResponse.json(
      {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Invalid Steam URL, ID, or Friend Code',
      },
      { status: 400 }
    );
  }

  let steamId = parsed.value;
  if (parsed.kind === 'vanity') {
    const vanityRes = await fetchJson<{ response?: { success?: number; steamid?: string } }>(
      `${STEAM_API_BASE}/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(apiKey)}&vanityurl=${encodeURIComponent(parsed.value)}`
    );
    if (vanityRes?.response?.success !== 1 || !vanityRes.response.steamid) {
      return NextResponse.json(
        {
          ok: false,
          code: 'NOT_FOUND',
          message: `No public profile for "${parsed.value}"`,
        },
        { status: 404 }
      );
    }
    steamId = vanityRes.response.steamid;
  }

  const [summaryRes, levelRes, ownedRes, recentRes, itemsRes, badgesRes, friendsRes] =
    await Promise.all([
      fetchJson<{
        response?: {
          players?: Array<{
            steamid: string;
            personaname: string;
            profileurl: string;
            avatarfull: string;
            loccountrycode?: string;
            timecreated?: number;
            personastate?: number;
            gameextrainfo?: string;
          }>;
        };
      }>(
        `${STEAM_API_BASE}/ISteamUser/GetPlayerSummaries/v2/?key=${encodeURIComponent(apiKey)}&steamids=${steamId}`
      ),
      fetchJson<{ response?: { player_level?: number } }>(
        `${STEAM_API_BASE}/IPlayerService/GetSteamLevel/v1/?key=${encodeURIComponent(apiKey)}&steamid=${steamId}`
      ),
      fetchJson<{
        response?: {
          game_count?: number;
          games?: Array<{
            appid: number;
            name?: string;
            playtime_forever?: number;
            playtime_2weeks?: number;
          }>;
        };
      }>(
        `${STEAM_API_BASE}/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(apiKey)}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1`
      ),
      fetchJson<{
        response?: {
          games?: Array<{
            appid: number;
            name?: string;
            playtime_forever?: number;
            playtime_2weeks?: number;
          }>;
        };
      }>(
        `${STEAM_API_BASE}/IPlayerService/GetRecentlyPlayedGames/v1/?key=${encodeURIComponent(apiKey)}&steamid=${steamId}&count=6`
      ),
      fetchJson<{
        response?: {
          avatar_frame?: { image_large?: string; image_small?: string };
          animated_avatar?: { image_large?: string; image_small?: string };
          profile_background?: { image_large?: string; image_small?: string };
        };
      }>(
        `${STEAM_API_BASE}/IPlayerService/GetProfileItemsEquipped/v1/?key=${encodeURIComponent(apiKey)}&steamid=${steamId}`
      ),
      fetchJson<{
        response?: {
          badges?: Array<{ badgeid: number }>;
          player_level?: number;
        };
      }>(
        `${STEAM_API_BASE}/IPlayerService/GetBadges/v1/?key=${encodeURIComponent(apiKey)}&steamid=${steamId}`
      ),
      fetchJson<{
        friendslist?: {
          friends?: Array<{ steamid: string }>;
        };
      }>(
        `${STEAM_API_BASE}/ISteamUser/GetFriendList/v1/?key=${encodeURIComponent(apiKey)}&steamid=${steamId}&relationship=friend`
      ),
    ]);

  const player = summaryRes?.response?.players?.[0];
  if (!player) {
    return NextResponse.json(
      {
        ok: false,
        code: 'NOT_FOUND',
        message: 'Profile not found',
      },
      { status: 404 }
    );
  }

  const ownedGames = ownedRes?.response?.games ?? [];
  const isPrivateGames = ownedGames.length === 0 && ownedRes?.response?.game_count === undefined;

  const totalMinutes = ownedGames.reduce((acc, g) => acc + (g.playtime_forever ?? 0), 0);
  const topGames: SteamGameItem[] = [...ownedGames]
    .sort((a, b) => (b.playtime_forever ?? 0) - (a.playtime_forever ?? 0))
    .slice(0, 12)
    .map((g) => ({
      appid: g.appid,
      name: g.name || `App ${g.appid}`,
      playtimeHours: Math.round(((g.playtime_forever ?? 0) / 60) * 10) / 10,
      playtime2WeeksHours: g.playtime_2weeks
        ? Math.round((g.playtime_2weeks / 60) * 10) / 10
        : undefined,
      headerUrl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${g.appid}/header.jpg`,
    }));

  const recentGames: SteamGameItem[] = (recentRes?.response?.games ?? []).slice(0, 6).map((g) => ({
    appid: g.appid,
    name: g.name || `App ${g.appid}`,
    playtimeHours: Math.round(((g.playtime_forever ?? 0) / 60) * 10) / 10,
    playtime2WeeksHours: g.playtime_2weeks
      ? Math.round((g.playtime_2weeks / 60) * 10) / 10
      : undefined,
    headerUrl: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${g.appid}/header.jpg`,
  }));

  const cosmetics: SteamEquippedCosmetics = {
    avatarFrameUrl: normalizeSteamAssetUrl(
      itemsRes?.response?.avatar_frame?.image_large || itemsRes?.response?.avatar_frame?.image_small
    ),
    animatedAvatarUrl: normalizeSteamAssetUrl(
      itemsRes?.response?.animated_avatar?.image_large ||
        itemsRes?.response?.animated_avatar?.image_small
    ),
    profileBackgroundUrl: normalizeSteamAssetUrl(
      itemsRes?.response?.profile_background?.image_large ||
        itemsRes?.response?.profile_background?.image_small
    ),
  };

  const data: SteamProfileData = {
    steamId: player.steamid,
    friendCode: steamId64ToFriendCode(player.steamid),
    personaName: player.personaname,
    profileUrl: player.profileurl,
    avatarUrl: player.avatarfull,
    countryCode: player.loccountrycode,
    timeCreated: player.timecreated,
    personaState: player.personastate ?? 0,
    currentGame: player.gameextrainfo,
    steamLevel: levelRes?.response?.player_level ?? badgesRes?.response?.player_level ?? null,
    totalGames: isPrivateGames ? null : (ownedRes?.response?.game_count ?? ownedGames.length),
    totalHours: isPrivateGames ? null : Math.round(totalMinutes / 60),
    badgesCount: badgesRes?.response?.badges ? badgesRes.response.badges.length : null,
    friendsCount: friendsRes?.friendslist?.friends ? friendsRes.friendslist.friends.length : null,
    isPrivateGames,
    topGames,
    recentGames,
    cosmetics,
    isDemo: false,
  };

  return NextResponse.json(
    { ok: true, data },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    }
  );
}
