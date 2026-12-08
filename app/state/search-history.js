const limit = 10;
export function searchHistoryQuery(value) {
    return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 160) : '';
}
function keyFor(uid) { return 'playprint.searchHistory.v1:' + encodeURIComponent(uid); }
function identity(value) { return value.normalize('NFKC').toLowerCase(); }
const empty = () => ({ Games: [], Users: [] });
function sanitize(value) {
    if (!Array.isArray(value))
        return [];
    const found = new Set();
    return value.flatMap(item => {
        const term = searchHistoryQuery(item), key = identity(term);
        if (term.length < 2 || found.has(key))
            return [];
        found.add(key);
        return [term];
    }).slice(0, limit);
}
export function createSearchHistory(storage) {
    // Guest history stays in memory, so a shared browser begins guest sessions blank.
    let guest = empty();
    function read(uid) {
        if (!uid)
            return guest;
        try {
            const data = JSON.parse(storage()?.getItem(keyFor(uid)) ?? 'null');
            return { Games: sanitize(data?.Games), Users: sanitize(data?.Users) };
        }
        catch {
            return empty();
        }
    }
    function change(uid, category, fn) {
        const state = read(uid);
        const next = { ...state, [category]: sanitize(fn(state[category])) };
        if (!uid) {
            guest = next;
            return;
        }
        try {
            storage()?.setItem(keyFor(uid), JSON.stringify(next));
        }
        catch { /* local storage may be unavailable */ }
    }
    return {
        list: (uid, category) => [...read(uid)[category]],
        remember: (uid, category, value) => {
            const query = searchHistoryQuery(value);
            if (query.length >= 2)
                change(uid, category, rows => [query, ...rows]);
        },
        remove: (uid, category, value) => change(uid, category, rows => rows.filter(row => identity(row) !== identity(value))),
        clear: (uid, category) => change(uid, category, () => []),
        resetGuest: () => { guest = empty(); },
    };
}
