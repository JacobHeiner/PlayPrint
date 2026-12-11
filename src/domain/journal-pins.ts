export const journalPinOverridesKey = 'playprint.journalPinOverrides.v7';
type Override = { pinned: boolean; at: number };
type Overrides = Record<string, Override>;

function pinOverrides(raw: unknown): Overrides {
  const result: Overrides = Object.create(null);
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw)) {
      if (!key || key.length > 300 || !value || typeof value !== 'object' ||
          typeof value.pinned !== 'boolean' || !Number.isSafeInteger(value.at) || value.at < 0) continue;
      result[key] = { pinned: value.pinned, at: value.at };
    }
  }
  return result;
}

export function journalIsPinned(id: string, manual: readonly string[], auto: boolean, raw: unknown) {
  const choice = pinOverrides(raw)[id];
  return choice ? choice.pinned : auto || manual.includes(id);
}

export function journalPinLookup(manual: readonly string[], active: ReadonlySet<string>, raw: unknown) {
  const overrides = pinOverrides(raw);
  const pinned = new Set(manual);
  return (id: string) => overrides[id]?.pinned ?? (active.has(id) || pinned.has(id));
}

export function changeJournalPin(raw: unknown, id: string, pinned: boolean, now: number) {
  const result = pinOverrides(raw);
  if (id && id.length <= 300 && Number.isSafeInteger(now) && now >= 0)
    result[id] = { pinned, at: Math.max(now, (result[id]?.at ?? -1) + 1) };
  return result;
}

export function mergeJournalPinOverrides(remote: string | null, local: string | null) {
  const parse = (raw: string | null): Overrides => {
    try { return pinOverrides(JSON.parse(raw ?? '{}')); } catch { return pinOverrides(null); }
  };
  const a = parse(remote), b = parse(local);
  return JSON.stringify(Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map(key => {
    const x = a[key], y = b[key];
    const picked = !x ? y : !y ? x : x.at !== y.at ? (x.at > y.at ? x : y) : (x.pinned ? y : x);
    return [key, picked];
  })));
}
