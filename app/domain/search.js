// Search normalization is deliberately separate from persistent game identity.
export const normalizeSearch = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const aliases = new Map(Object.entries({
    botw: 'breath of the wild', totk: 'tears of the kingdom', oot: 'ocarina of time',
    ww: 'wind waker', windwaker: 'wind waker', wimd: 'wind',
    rdr2: 'red dead redemption 2', 'red ded 2': 'red dead redemption 2',
    nms: 'no mans sky', 'zelda ww': 'wind waker'
}));
const romanNumbers = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx'];
const numberForm = (s) => normalizeSearch(s).replace(/\b(?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii|xiv|xv|xvi|xvii|xviii|xix|xx)\b/g, m => String(romanNumbers.indexOf(m) + 1));
const platformAliases = [
    ['wii u', 'nintendo wii u'], ['wii', 'nintendo wii'], ['gamecube', 'game cube', 'nintendo gamecube', 'gc'],
    ['xbox 360', 'x360'], ['xbox one', 'xb1'], ['xbox series x s', 'xbox series x', 'xbox series s', 'xsx'], ['xbox'],
    ['playstation 5', 'ps5'], ['playstation 4', 'ps4'], ['playstation 3', 'ps3'], ['playstation 2', 'ps2'], ['playstation', 'ps1', 'psx'],
    ['nintendo switch 2', 'switch 2'], ['nintendo switch', 'switch'], ['nintendo 3ds', '3ds'], ['nintendo ds', 'nds'],
    ['nintendo 64', 'n64'], ['game boy advance', 'gba'], ['game boy color', 'gbc'], ['game boy', 'gameboy'],
    ['pc', 'windows', 'pc microsoft windows'], ['steam deck'], ['psp', 'playstation portable'], ['ps vita', 'playstation vita']
];
function splitPlatform(q) {
    const n = normalizeSearch(q);
    const candidates = platformAliases.flatMap((group, index) => group.map(alias => ({ alias, index }))).sort((a, b) => b.alias.length - a.alias.length);
    for (const { alias, index } of candidates) {
        if (n.endsWith(' ' + alias))
            return { title: n.slice(0, -alias.length).trim(), platform: index };
        if (n.startsWith(alias + ' '))
            return { title: n.slice(alias.length).trim(), platform: index };
    }
    return { title: n, platform: -1 };
}
function matchesPlatform(meta, platform) {
    if (platform < 0)
        return true;
    const platforms = meta?.platforms || [];
    return platforms.some(p => platformAliases[platform].includes(normalizeSearch(p)));
}
export function searchQueries(q) {
    const n = splitPlatform(q).title;
    const expanded = aliases.get(n) || n.split(' ').map(w => aliases.get(w) || w).join(' ');
    const words = expanded.split(' ').filter(w => !['the', 'of', 'a', 'and'].includes(w));
    const fallback = words.filter(w => w.length >= 3).sort((a, b) => b.length - a.length)[0];
    const numeric = numberForm(expanded);
    const roman = numeric.replace(/\b(?:[1-9]|1\d|20)\b/g, m => romanNumbers[Number(m) - 1]);
    const original = splitPlatform(q).platform < 0 ? q.trim() : n;
    return [...new Set([expanded !== n ? expanded : original, numeric !== expanded ? numeric : roman, fallback, original].filter((x) => Boolean(x)))].slice(0, 3);
}
function distance(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const next = [i];
        for (let j = 1; j <= b.length; j++)
            next[j] = Math.min(next[j - 1] + 1, prev[j] + 1, prev[j - 1] + Number(a[i - 1] !== b[j - 1]));
        prev = next;
    }
    return prev[b.length];
}
export function relevance(name, q) {
    const n = numberForm(name), raw = numberForm(splitPlatform(q).title);
    const s = numberForm(searchQueries(q)[0] || '');
    if (!s)
        return 0;
    if (n === raw || n === s)
        return 100;
    if (n.replace(/ /g, '') === s.replace(/ /g, ''))
        return 98;
    const subtitle = numberForm(name.split(':').slice(1).join(':')).replace(/^the /, '');
    if (subtitle === s.replace(/^the /, ''))
        return 95;
    if (n.includes(s))
        return 85;
    const stop = ['the', 'of', 'a', 'and'];
    const words = s.split(' ').filter(w => !stop.includes(w)), title = n.split(' ').filter(w => !stop.includes(w));
    if (!words.length)
        return 0;
    let total = 0;
    for (const w of words) {
        let best = 0;
        for (const t of title) {
            if (w === t)
                best = Math.max(best, 1);
            else if (w.length >= 3 && t.startsWith(w))
                best = Math.max(best, .85);
            else if (w.length >= 4 && Math.abs(w.length - t.length) <= 2 && distance(w, t) <= (w.length >= 7 ? 2 : 1))
                best = Math.max(best, .7);
        }
        if (!best)
            return 0;
        total += best;
    }
    return 45 + 35 * total / words.length;
}
export function eligibleRelease(label = '', name = '') {
    const type = normalizeSearch(label);
    return (['main game', 'original release', 'game', 'remake', 'remaster'].includes(type)) &&
        !/\b(fan game|fan remake|fan project|unofficial remake|unreal engine|virtual console|randomizers?|randomiser[s]?|rom hacks?|rom modifications?|rom mods?|fan mods?|fan made|fanmade|unofficial mod|expansion disk|expansion disc|tech demo|translation patch|fan translation)\b/i.test(name) &&
        !/\bocarina of time\s*[-:]\s*gold quest\b|\btwilight princess multiplayer\b/i.test(name) &&
        !/\((?:spanish|dutch|french|german|italian|japanese|english|european|usa|japan|europe|español|nederlands)(?: version| edition)?\)\s*$/i.test(name);
}
function releaseQuality(name, meta) {
    const m = meta;
    const platforms = m?.platforms || [];
    const browserOnly = platforms.length > 0 && platforms.every(p => /^(web browser|browser)$/i.test(p));
    const promotional = /\b(promotional (?:game|minigame|mini game)|advertising game|advergame|companion minigame)\b/i.test(m?.summary || '') ||
        /\b(matching game|memory game|promotional minigame|promotional game)\b/i.test(name);
    return { browserOnly, promotional };
}
export function isPromotionalBrowserGame(name, meta) {
    const { browserOnly, promotional } = releaseQuality(name, meta);
    return browserOnly && promotional;
}
function searchQuality(name, meta, q) {
    const { browserOnly, promotional } = releaseQuality(name, meta);
    const exact = numberForm(name) === numberForm(splitPlatform(q).title);
    if (browserOnly && promotional && !exact)
        return -1000;
    return exact ? 0 : (browserOnly ? -12 : 0) + (promotional ? -18 : 0);
}
export function rankGames(games, q) {
    const unique = new Map();
    for (const g of games) {
        const meta = g.meta;
        const label = meta?.label || '';
        if (meta?.excludedFromSearch)
            continue;
        if (!matchesPlatform(g.meta, splitPlatform(q).platform))
            continue;
        if (!eligibleRelease(label || (/^game-\d+$/.test(g.id) ? 'Main Game' : ''), g.name))
            continue;
        if (!unique.has(g.id) || g.meta)
            unique.set(g.id, g);
    }
    const titles = new Map();
    for (const g of unique.values()) {
        const label = normalizeSearch(g.meta?.label || '');
        const key = normalizeSearch(g.name) + (['remake', 'remaster'].includes(label) ? ':' + label : '');
        const old = titles.get(key);
        if (!old || (!old.id.startsWith('igdb:') && g.id.startsWith('igdb:')))
            titles.set(key, g);
    }
    return [...titles.values()].map(g => ({ g, score: relevance(g.name, q) + searchQuality(g.name, g.meta, q) })).filter(x => x.score > 0).sort((a, b) => b.score - a.score || a.g.name.length - b.g.name.length || a.g.name.localeCompare(b.g.name)).map(x => x.g);
}
