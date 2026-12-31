import { NextRequest, NextResponse } from 'next/server';
import { parseSteamQuery, steamId64ToFriendCode } from '@/games/steam/api';
import { ACCENT_PALETTES } from '@/games/steam/types';

export const runtime = 'nodejs';

const STEAM_API_BASE = 'https://api.steampowered.com';
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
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
  return false;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clipText(str: string, max: number): string {
  if (str.length <= max) return str;
  return `${str.slice(0, max - 1)}…`;
}

async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, { signal: controller.signal, next: { revalidate: 300 } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAvatarDataUri(url: string): Promise<string | null> {
  if (!url) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller.signal, next: { revalidate: 600 } });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || 'image/jpeg';
    if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(ct.split(';')[0].trim())) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > 250_000) return null;
    return `data:${ct.split(';')[0].trim()};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function renderCardSvg(params: {
  name: string;
  joined: string;
  level: string;
  games: string;
  hours: string;
  friendCode: string;
  topGameName: string;
  topGameHours: string;
  avatarDataUri: string | null;
  accentHex: string;
  accentBorder: string;
  transparentBg: boolean;
}): string {
  const {
    name,
    joined,
    level,
    games,
    hours,
    friendCode,
    topGameName,
    topGameHours,
    avatarDataUri,
    accentHex,
    accentBorder,
    transparentBg,
  } = params;

  const W = 680;
  const H = topGameName ? 268 : 206;
  const font = "'Plus Jakarta Sans', 'Segoe UI', system-ui, -apple-system, sans-serif";

  const avatarMarkup = avatarDataUri
    ? `<clipPath id="avClip"><rect x="28" y="26" width="66" height="66" rx="14"/></clipPath>
       <image href="${avatarDataUri}" x="28" y="26" width="66" height="66" preserveAspectRatio="xMidYMid slice" clip-path="url(#avClip)"/>
       <rect x="28" y="26" width="66" height="66" rx="14" fill="none" stroke="${escapeXml(accentBorder)}" stroke-width="1.6"/>`
    : `<rect x="28" y="26" width="66" height="66" rx="14" fill="#181D27" stroke="${escapeXml(accentBorder)}" stroke-width="1.6"/>`;

  const topGameMarkup = topGameName
    ? `<rect x="28" y="168" width="624" height="54" rx="14" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.10)" stroke-width="1"/>
       <text x="46" y="191" fill="#FFFFFF" font-size="16" font-weight="800" font-family="${font}">${escapeXml(clipText(topGameName, 44))}</text>
       <text x="46" y="211" fill="#9CA6B7" font-size="13" font-weight="700" font-family="${font}">${escapeXml(topGameHours)}</text>`
    : '';

  const footerY = topGameName ? 248 : 184;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(name)} Steam Card">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#131822"/>
      <stop offset="100%" stop-color="#0B0E14"/>
    </linearGradient>
    <radialGradient id="accentGlow" cx="88%" cy="15%" r="55%">
      <stop offset="0%" stop-color="${escapeXml(accentHex)}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#0B0E14" stop-opacity="0"/>
    </radialGradient>
  </defs>

  ${
    transparentBg
      ? `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="22" fill="rgba(12,15,22,0.88)" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>`
      : `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="22" fill="url(#bgGrad)" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
         <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="22" fill="url(#accentGlow)"/>`
  }

  ${avatarMarkup}

  <text x="110" y="57" fill="#FFFFFF" font-size="27" font-weight="800" font-family="${font}">${escapeXml(clipText(name, 26))}</text>
  <text x="110" y="81" fill="#9AA4B4" font-size="14" font-weight="600" font-family="${font}">Since ${escapeXml(joined)} · Friend Code ${escapeXml(friendCode)}</text>

  <!-- Level Pill -->
  <text x="588" y="61" fill="#9AA4B4" font-size="13" font-weight="700" text-anchor="end" font-family="${font}">Level</text>
  <circle cx="622" cy="57" r="21" fill="rgba(255,255,255,0.06)" stroke="${escapeXml(accentHex)}" stroke-width="2"/>
  <text x="622" y="62" fill="#FFFFFF" font-size="15" font-weight="800" text-anchor="middle" font-family="${font}">${escapeXml(level)}</text>

  <line x1="28" y1="106" x2="652" y2="106" stroke="rgba(255,255,255,0.09)" stroke-width="1"/>

  <!-- 4 Bold Stats -->
  <text x="28" y="135" fill="#FFFFFF" font-size="22" font-weight="800" font-family="${font}">${escapeXml(games)}</text>
  <text x="28" y="153" fill="#8C96A8" font-size="12" font-weight="700" font-family="${font}">Games</text>

  <text x="184" y="135" fill="#FFFFFF" font-size="22" font-weight="800" font-family="${font}">${escapeXml(hours)}</text>
  <text x="184" y="153" fill="#8C96A8" font-size="12" font-weight="700" font-family="${font}">Playtime</text>

  <text x="348" y="135" fill="#FFFFFF" font-size="22" font-weight="800" font-family="${font}">${escapeXml(level)}</text>
  <text x="348" y="153" fill="#8C96A8" font-size="12" font-weight="700" font-family="${font}">Level</text>

  <text x="504" y="135" fill="#FFFFFF" font-size="22" font-weight="800" font-family="${font}">${escapeXml(joined)}</text>
  <text x="504" y="153" fill="#8C96A8" font-size="12" font-weight="700" font-family="${font}">Joined</text>

  ${topGameMarkup}

  <!-- Footer: Steam icon + bannrr -->
  <g transform="translate(28, ${footerY - 13}) scale(0.65)" fill="#8C96A8">
    <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658a3.4 3.4 0 0 1 1.912-.59q.094.001.188.006l2.861-4.142V8.91a4.53 4.53 0 0 1 4.524-4.524c2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911l.004.159a3.39 3.39 0 0 1-3.39 3.396a3.41 3.41 0 0 1-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0"/>
  </g>
  <text x="50" y="${footerY}" fill="#8C96A8" font-size="12" font-weight="700" font-family="${font}">Steam</text>
  <text x="652" y="${footerY}" fill="rgba(255,255,255,0.4)" font-size="13" font-weight="800" text-anchor="end" font-family="${font}">bannrr</text>
</svg>`;
}

function renderStatusSvg(title: string, subtitle: string, accentHex: string): string {
  const font = "'Plus Jakarta Sans', 'Segoe UI', system-ui, -apple-system, sans-serif";
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="680" height="148" viewBox="0 0 680 148" role="img" aria-label="${escapeXml(title)}">
  <rect x="1" y="1" width="678" height="146" rx="22" fill="#0E121A" stroke="rgba(255,255,255,0.14)" stroke-width="1.5"/>
  <text x="32" y="64" fill="#FFFFFF" font-size="22" font-weight="800" font-family="${font}">${escapeXml(title)}</text>
  <text x="32" y="96" fill="#9AA4B4" font-size="14" font-weight="600" font-family="${font}">${escapeXml(subtitle)}</text>
  <text x="648" y="122" fill="${escapeXml(accentHex)}" font-size="13" font-weight="800" text-anchor="end" font-family="${font}">bannrr.r4yv.tech</text>
</svg>`;
}

export async function GET(req: NextRequest) {
  const accentParam = (req.nextUrl.searchParams.get('accent') ?? 'brass') as keyof typeof ACCENT_PALETTES;
  const palette = ACCENT_PALETTES[accentParam] ?? ACCENT_PALETTES.brass;

  if (isRateLimited(req)) {
    return new NextResponse(
      renderStatusSvg('Rate Limit Reached', 'Wait a moment and refresh', palette.primary),
      {
        status: 429,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    );
  }

  const transparentBg = req.nextUrl.searchParams.get('bg') === 'transparent';

  const rawQuery = req.nextUrl.searchParams.get('q') ?? '';
  const apiKey = process.env.STEAM_API_KEY?.trim();
  const parsed = parseSteamQuery(rawQuery);

  if (!apiKey || !parsed) {
    const svg = renderCardSvg({
      name: 'Nightwatch',
      joined: '2019',
      level: '42',
      games: '84',
      hours: '1,428h',
      friendCode: '852079950',
      topGameName: 'Batman: Arkham City GOTY',
      topGameHours: '118h played',
      avatarDataUri: null,
      accentHex: palette.primary,
      accentBorder: palette.border,
      transparentBg,
    });
    return new NextResponse(svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  let steamId = parsed.kind === 'steamid64' ? parsed.value : '';
  if (parsed.kind === 'vanity') {
    const vanity = await fetchJson<{ response?: { success: number; steamid?: string } }>(
      `${STEAM_API_BASE}/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(apiKey)}&vanityurl=${encodeURIComponent(parsed.value)}`
    );
    if (vanity?.response?.success === 1 && vanity.response.steamid) {
      steamId = vanity.response.steamid;
    }
  }

  if (!steamId) {
    return new NextResponse(
      renderStatusSvg(
        'Steam Profile Not Found',
        'Check your vanity slug, SteamID64, or Friend Code',
        palette.primary
      ),
      {
        status: 404,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    );
  }

  const [summaryRes, levelRes, ownedRes] = await Promise.all([
    fetchJson<{
      response?: {
        players?: {
          personaname: string;
          avatarfull: string;
          timecreated?: number;
        }[];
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
        games?: { name?: string; playtime_forever?: number }[];
      };
    }>(
      `${STEAM_API_BASE}/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(apiKey)}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1`
    ),
  ]);

  const player = summaryRes?.response?.players?.[0];
  if (!player) {
    return new NextResponse(
      renderStatusSvg(
        'Steam Profile Unavailable',
        'Verify the Steam profile is public and try again',
        palette.primary
      ),
      {
        status: 404,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    );
  }

  const gamesList = ownedRes?.response?.games ?? [];
  const totalMinutes = gamesList.reduce((acc, g) => acc + (g.playtime_forever ?? 0), 0);
  const sortedGames = [...gamesList].sort(
    (a, b) => (b.playtime_forever ?? 0) - (a.playtime_forever ?? 0)
  );
  const top = sortedGames[0];
  const avatarDataUri = await fetchAvatarDataUri(player.avatarfull);

  const svg = renderCardSvg({
    name: player.personaname || 'Steam Player',
    joined: player.timecreated ? String(new Date(player.timecreated * 1000).getUTCFullYear()) : '—',
    level: levelRes?.response?.player_level != null ? String(levelRes.response.player_level) : '—',
    games:
      ownedRes?.response?.game_count != null
        ? ownedRes.response.game_count.toLocaleString('en-US')
        : '—',
    hours:
      gamesList.length > 0 ? `${Math.round(totalMinutes / 60).toLocaleString('en-US')}h` : '—',
    friendCode: steamId64ToFriendCode(steamId),
    topGameName: top?.name ?? '',
    topGameHours: top ? `${Math.round((top.playtime_forever ?? 0) / 60)}h played` : '',
    avatarDataUri,
    accentHex: palette.primary,
    accentBorder: palette.border,
    transparentBg,
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1800',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
