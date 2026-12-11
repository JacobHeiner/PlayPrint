export const journalPinOverridesKey = 'playprint.journalPinOverrides.v7';
function pinOverrides(raw) {
    const result = Object.create(null);
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        for (const [key, value] of Object.entries(raw)) {
            if (!key || key.length > 300 || !value || typeof value !== 'object' ||
                typeof value.pinned !== 'boolean' || !Number.isSafeInteger(value.at) || value.at < 0)
                continue;
            result[key] = { pinned: value.pinned, at: value.at };
        }
    }
    return result;
}
export function journalIsPinned(id, manual, auto, raw) {
    const choice = pinOverrides(raw)[id];
    return choice ? choice.pinned : auto || manual.includes(id);
}
export function journalPinLookup(manual, active, raw) {
    const overrides = pinOverrides(raw);
    const pinned = new Set(manual);
    return (id) => overrides[id]?.pinned ?? (active.has(id) || pinned.has(id));
}
export function changeJournalPin(raw, id, pinned, now) {
    const result = pinOverrides(raw);
    if (id && id.length <= 300 && Number.isSafeInteger(now) && now >= 0)
        result[id] = { pinned, at: Math.max(now, (result[id]?.at ?? -1) + 1) };
    return result;
}
export function mergeJournalPinOverrides(remote, local) {
    const parse = (raw) => {
        try {
            return pinOverrides(JSON.parse(raw ?? '{}'));
        }
        catch {
            return pinOverrides(null);
        }
    };
    const a = parse(remote), b = parse(local);
    return JSON.stringify(Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map(key => {
        const x = a[key], y = b[key];
        const picked = !x ? y : !y ? x : x.at !== y.at ? (x.at > y.at ? x : y) : (x.pinned ? y : x);
        return [key, picked];
    })));
}
