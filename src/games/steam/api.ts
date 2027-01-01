import type { SteamProfileData } from './types';

const STEAM_ID64_BASE = BigInt('76561197960265728');

export type ParsedSteamInput =
  | { kind: 'steamid64'; value: string }
  | { kind: 'vanity'; value: string };

/**
 * Accepts:
 * - Full profile URL: https://steamcommunity.com/id/gaben or /profiles/7656119...
 * - 17-digit SteamID64
 * - Steam Friend Code (short numeric AccountID, e.g., 123456789)
 * - Raw custom vanity name
 */
export function parseSteamQuery(raw: string): ParsedSteamInput | null {
  const input = raw.trim();
  if (!input) return null;

  const profileMatch = input.match(/steamcommunity\.com\/profiles\/(\d{17})/i);
  if (profileMatch) {
    return { kind: 'steamid64', value: profileMatch[1] };
  }

  const vanityMatch = input.match(/steamcommunity\.com\/id\/([a-zA-Z0-9_-]+)/i);
  if (vanityMatch) {
    return { kind: 'vanity', value: vanityMatch[1] };
  }

  // Raw 17-digit SteamID64
  if (/^7656119\d{10}$/.test(input)) {
    return { kind: 'steamid64', value: input };
  }

  // Steam Friend Code (32-bit account ID, typically 1 to 10 digits)
  if (/^\d{1,10}$/.test(input)) {
    try {
      const accountId = BigInt(input);
      if (accountId > BigInt(0) && accountId <= BigInt('4294967295')) {
        return { kind: 'steamid64', value: (STEAM_ID64_BASE + accountId).toString() };
      }
    } catch {
      return null;
    }
  }

  // Fallback: custom vanity URL slug
  if (/^[a-zA-Z0-9_-]{2,64}$/.test(input)) {
    return { kind: 'vanity', value: input };
  }

  return null;
}

export function steamId64ToFriendCode(steamId64: string): string {
  try {
    const id = BigInt(steamId64);
    if (id > STEAM_ID64_BASE) {
      return (id - STEAM_ID64_BASE).toString();
    }
  } catch {
    // ignore
  }
  return '';
}

export interface SteamLookupError {
  code: 'MISSING_API_KEY' | 'INVALID_INPUT' | 'NOT_FOUND' | 'UPSTREAM_ERROR';
  message: string;
}

export async function fetchSteamProfile(query: string): Promise<
  { ok: true; data: SteamProfileData } | { ok: false; error: SteamLookupError }
> {
  const res = await fetch(`/api/steam?q=${encodeURIComponent(query.trim())}`);
  const payload = (await res.json().catch(() => null)) as {
    ok?: boolean;
    code?: SteamLookupError['code'];
    message?: string;
    data?: SteamProfileData;
  } | null;

  if (!res.ok || !payload?.ok || !payload.data) {
    return {
      ok: false,
      error: {
        code: payload?.code || 'UPSTREAM_ERROR',
        message:
          payload?.message || 'Could not load that Steam profile. Verify the ID is public and try again.',
      },
    };
  }

  return { ok: true, data: payload.data };
}

/**
 * Wraps official Steam CDN image URLs through our strict allowlisted proxy
 * so HTML5 Canvas 2D stays untainted for PNG and MP4 export.
 */
export function toCanvasSafeImageUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('/') || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  if (/^https:\/\//i.test(url)) {
    return `/api/proxy-image?url=${encodeURIComponent(url)}`;
  }
  return null;
}
