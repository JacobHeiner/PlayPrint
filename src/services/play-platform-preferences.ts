import { normalizePlayPlatform } from '../domain/play-platform.js';
import { readPref, writePref } from './preferences.js';

export const playPlatformPreferencesKey = 'playprint.playPlatformPreferences.v1';
type Saved = { platform: string | null; time: number };
const maximumEntries = 2_000;

function entries(value: unknown): [string, Saved][] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  return Object.entries(value).flatMap(([id, record]) => {
    if (!id || id.length > 300 || !record || typeof record !== 'object' || !Number.isFinite(record.time) || record.time <= 0) return [];
    const platform = record.platform === null ? null : normalizePlayPlatform(record.platform);
    return platform === undefined ? [] : [[id, { platform, time: record.time }] as [string, Saved]];
  });
}

function joined(...values: unknown[]) {
  const byGame = new Map<string, Saved>();
  for (const value of values) for (const [id, incoming] of entries(value)) {
    const old = byGame.get(id);
    if (!old || old.time < incoming.time || (old.time === incoming.time &&
      (incoming.platform === null || (old.platform !== null && String(incoming.platform) > old.platform)))) byGame.set(id, incoming);
  }
  return Object.fromEntries([...byGame].sort(([a, x], [b, y]) => y.time - x.time || a.localeCompare(b)).slice(0, maximumEntries));
}

export function mergePlayPlatformPreferences(a: string | null, b: string | null) {
  const parse = (raw: string | null) => { try { return JSON.parse(raw ?? '{}'); } catch { return {}; } };
  return JSON.stringify(joined(parse(a), parse(b)));
}

export function suggestedPlayPlatform(gameId: string): string | undefined {
  if (!gameId) return;
  const local = readPref<unknown>(playPlatformPreferencesKey, {});
  return entries(local).find(([id]) => id === gameId)?.[1].platform ?? undefined;
}

export function rememberPlayPlatform(gameId: string, platform: string | null | undefined) {
  if (!gameId || gameId.length > 300) return;
  const stored = joined(readPref<unknown>(playPlatformPreferencesKey, {}));
  const next = normalizePlayPlatform(platform) ?? null;
  const previous = Object.hasOwn(stored, gameId) ? stored[gameId] : undefined;
  if ((previous?.platform ?? null) === next) return;
  writePref(playPlatformPreferencesKey, joined(stored, {
    [gameId]: { platform: next, time: Math.max(Date.now(), (previous?.time ?? 0) + 1) },
  }));
}
