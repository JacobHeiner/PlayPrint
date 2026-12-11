// Only transient negative lookup hints belong here. Never store game records.
export const maxArtworkRetryHints = 1024;

export function boundedArtworkRetryHints(value: unknown, now: number, key: string, until: number) {
  const prior = value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : [];
  const active = prior.filter((entry): entry is [string, number] =>
    entry[0] !== key && typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] > now);
  if (active.length >= maxArtworkRetryHints) {
    active.sort((left, right) => right[1] - left[1]);
    active.length = maxArtworkRetryHints - 1;
  }
  return Object.fromEntries([...active, [key, until]]);
}
