import type { PublicPlayerProfile } from './models.js';

export const discoveryPageSize = 8;
export const discoveryDisplayLimit = 5;
export const discoveryCacheMs = 90_000;
export const discoveryFailureMs = 15_000;

export type DiscoveryPlayer = {
  id: string;
  profile: Pick<PublicPlayerProfile, 'displayName' | 'bio' | 'icon' | 'iconColor' | 'color' | 'ringColor' | 'avatarUrl'>;
  reviews?: number;
};

export function discoveryPivot(owner: string, now: number) {
  // Rotate start points without collecting the directory or ranking people.
  let hash = Math.floor(now / 86_400_000);
  for (const ch of owner) hash = Math.imul(hash ^ ch.charCodeAt(0), 16_777_619);
  const day = Math.floor(now / 86_400_000);
  return String.fromCharCode(97 + ((hash >>> 0) + day) % 26);
}

export function publicDiscoveryPlayer(id: string, p: PublicPlayerProfile): DiscoveryPlayer | null {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id) || typeof p.displayName !== 'string' || !p.displayName.trim()) return null;
  // The public projection may carry other large blobs or private substitutes.
  // Retain only the fields needed to identify a player and optional public counts.
  const { displayName, bio, icon, iconColor, color, ringColor, avatarUrl } = p;
  const reviews = p.visibility?.reviews === 'public' && p.visibility.statistics === 'public' &&
    typeof p.reviewCount === 'number' && Number.isSafeInteger(p.reviewCount) && p.reviewCount >= 0 ? p.reviewCount : undefined;
  return { id, profile: { displayName: displayName.slice(0,80), bio: typeof bio === 'string' ? bio.slice(0,80) : undefined,
    icon, iconColor, color, ringColor, avatarUrl }, ...(reviews === undefined ? {} : { reviews }) };
}

export function eligibleDiscoveryPlayers(rows: readonly DiscoveryPlayer[], uid: string | null, following: ReadonlySet<string>, blocked: ReadonlySet<string> = new Set()) {
  const result: DiscoveryPlayer[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (row.id === uid || following.has(row.id) || blocked.has(row.id) || seen.has(row.id)) continue;
    seen.add(row.id);
    result.push(row);
    if (result.length === discoveryDisplayLimit) break;
  }
  return result;
}
