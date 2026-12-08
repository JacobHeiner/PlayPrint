// Search normalization is deliberately separate from persistent game identity.
export const normalizeSearch = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const aliases = new Map(Object.entries({
  botw: 'breath of the wild', totk: 'tears of the kingdom', oot: 'ocarina of time',
  ww: 'wind waker', windwaker: 'wind waker', wimd: 'wind',
  rdr2: 'red dead redemption 2', 'red ded 2': 'red dead redemption 2',
  nms: 'no mans sky', 'zelda ww': 'wind waker'
}));

const romanNumbers = ['i','ii','iii','iv','v','vi','vii','viii','ix','x','xi','xii','xiii','xiv','xv','xvi','xvii','xviii','xix','xx'];
const numberForm = (s: string) => normalizeSearch(s).replace(/\b(?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii|xiv|xv|xvi|xvii|xviii|xix|xx)\b/g, m => String(romanNumbers.indexOf(m)+1));
const platformAliases = [
  ['wii u','nintendo wii u'], ['wii','nintendo wii'], ['gamecube','game cube','nintendo gamecube','gc'],
  ['xbox 360','x360'], ['xbox one','xb1'], ['xbox series x s','xbox series x','xbox series s','xsx'], ['xbox'],
  ['playstation 5','ps5'], ['playstation 4','ps4'], ['playstation 3','ps3'], ['playstation 2','ps2'], ['playstation','ps1','psx'],
  ['nintendo switch 2','switch 2'], ['nintendo switch','switch'], ['nintendo 3ds','3ds'], ['nintendo ds','nds'],
  ['nintendo 64','n64'], ['game boy advance','gba'], ['game boy color','gbc'], ['game boy','gameboy'],
  ['pc','windows','pc microsoft windows'], ['steam deck'], ['psp','playstation portable'], ['ps vita','playstation vita']
];
function splitPlatform(q: string) {
  const n = normalizeSearch(q);
  const candidates = platformAliases.flatMap((group,index)=>group.map(alias=>({alias,index}))).sort((a,b)=>b.alias.length-a.alias.length);
  for(const {alias,index} of candidates) {
    const suffix = n.replace(/\s+(?:on|for)$/, '');
    if(suffix.endsWith(' '+alias)) return {title:suffix.slice(0,-alias.length).trim(),platform:index};
    if(n.startsWith(alias+' ')) return {title:n.slice(alias.length).trim(),platform:index};
  }
  return {title:n,platform:-1};
}
function platformMatch(meta: unknown, platform: number) {
  if(platform<0) return false;
  const platforms = (meta as {platforms?: string[]} | undefined)?.platforms || [];
  return platforms.some(p=>platformAliases[platform].includes(normalizeSearch(p)));
}

type EditionIntent = 'original' | 'remake' | 'remaster';
interface SearchIntent { title: string; platform: number; year?: string; edition?: EditionIntent }

function parseSearchIntent(q: string): SearchIntent {
  let title = normalizeSearch(q);
  let edition: EditionIntent | undefined;
  const descriptors: [RegExp, EditionIntent][] = [
    [/\b(?:original release|original version|original game)\b|\boriginal\s*$/g, 'original'],
    [/\b(?:remakes?|remade)\b/g, 'remake'],
    [/\b(?:remasters?|remastered)\b/g, 'remaster'],
  ];
  for (const [pattern, value] of descriptors) {
    if (pattern.test(title)) {
      edition ||= value;
      title = title.replace(pattern, ' ');
    }
  }
  const years = [...title.matchAll(/\b(?:19|20)\d{2}\b/g)].map(match => match[0]);
  const year = years.at(-1);
  if (year) title = title.replace(new RegExp('\\b' + year + '\\b', 'g'), ' ');
  const parsedPlatform = splitPlatform(title.replace(/\b(?:on|for)\b/g, ' '));
  title = parsedPlatform.title.replace(/\s+/g, ' ').trim();
  return { title, platform: parsedPlatform.platform, ...(year ? { year } : {}), ...(edition ? { edition } : {}) };
}

function expandedSearchTitle(title: string) {
  const expanded = aliases.get(title) || title.split(' ').map(word => aliases.get(word) || word).join(' ');
  const numeric = numberForm(expanded);
  return { expanded, numeric };
}

export function searchQueries(q: string): string[] {
  const { title } = parseSearchIntent(q);
  if (!title) return [];
  const { expanded, numeric } = expandedSearchTitle(title);
  const words = expanded.split(' ').filter(w => !['the','of','a','and'].includes(w));
  const fallback = words.filter(w => w.length >= 3).sort((a,b) => b.length-a.length)[0];
  const roman = numeric.replace(/\b(?:[1-9]|1\d|20)\b/g, m=>romanNumbers[Number(m)-1]);
  return [...new Set([expanded, numeric !== expanded ? numeric : roman, fallback].filter((x): x is string => Boolean(x)))].slice(0,3);
}
function distance(a: string,b: string) {
  let prev = Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const next=[i];
    for(let j=1;j<=b.length;j++) next[j]=Math.min(next[j-1]+1,prev[j]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));
    prev=next;
  }
  return prev[b.length];
}
export function relevance(name: string,q: string) {
  const intent = parseSearchIntent(q);
  const n=numberForm(name), raw=numberForm(intent.title);
  const s=numberForm(expandedSearchTitle(intent.title).expanded);
  if(!s) return 0;
  if(n===raw || n===s) return 100;
  if(n.replace(/ /g,'')===s.replace(/ /g,'')) return 98;
  const subtitle=numberForm(name.split(':').slice(1).join(':')).replace(/^the /,'');
  if(subtitle===s.replace(/^the /,'')) return 95;
  if(n.includes(s)) return 85;
  const stop=['the','of','a','and'];
  const words=s.split(' ').filter(w=>!stop.includes(w)), title=n.split(' ').filter(w=>!stop.includes(w));
  if(!words.length) return 0;
  let total=0;
  for(const w of words){
    let best=0;
    for(const t of title){
      if(w===t) best=Math.max(best,1);
      else if(w.length>=3 && t.startsWith(w)) best=Math.max(best,.85);
      else if(w.length>=4 && Math.abs(w.length-t.length)<=2 && distance(w,t)<= (w.length>=7?2:1)) best=Math.max(best,.7);
    }
    if(!best) return 0;
    total+=best;
  }
  return 45+35*total/words.length;
}
export function eligibleRelease(label: string = '', name: string = '') {
  const type = normalizeSearch(label);
  return (!type || ['main game','original release','game','remake','remaster','expanded game','enhanced edition','definitive edition'].includes(type) ||
    (type === 'port' && distinctEdition('', name))) &&
    !/\b(fan game|fan remake|fan project|unofficial remake|unreal engine|virtual console|randomizers?|randomiser[s]?|rom hacks?|rom modifications?|rom mods?|fan mods?|fan made|fanmade|unofficial mod|expansion disk|expansion disc|tech demo|translation patch|fan translation)\b/i.test(name) &&
    !/\bocarina of time\s*[-:]\s*gold quest\b|\btwilight princess multiplayer\b/i.test(name) &&
    !/\((?:spanish|dutch|french|german|italian|japanese|english|european|usa|japan|europe|español|nederlands)(?: version| edition)?\)\s*$/i.test(name);
}

export function distinctEdition(label: string, name: string) {
  return ['remake', 'remaster', 'expanded game', 'enhanced edition', 'definitive edition'].includes(normalizeSearch(label)) ||
    /(?:^mario kart 8 deluxe$|\b(?:hd|remastered|remake|enhanced edition|definitive edition|directors cut)$)/.test(normalizeSearch(name));
}

function releaseQuality(name: string, meta: unknown) {
  const m = (meta as {platforms?: string[]; summary?: string; developers?: string[]} | undefined);
  const platforms = m?.platforms || [];
  const browserOnly = platforms.length > 0 && platforms.every(p => /^(web browser|browser)$/i.test(p));
  const promotional = /\b(promotional (?:game|minigame|mini game)|advertising game|advergame|companion minigame)\b/i.test(m?.summary || '') ||
    /\b(matching game|memory game|promotional minigame|promotional game)\b/i.test(name);
  return { browserOnly, promotional };
}
export function isPromotionalBrowserGame(name: string, meta: unknown) {
  const { browserOnly, promotional } = releaseQuality(name, meta);
  return browserOnly && promotional;
}
function searchQuality(name: string, meta: unknown, q: string) {
  const { browserOnly, promotional } = releaseQuality(name, meta);
  const exact = numberForm(name) === numberForm(splitPlatform(q).title);
  if (browserOnly && promotional && !exact) return -1000;
  return exact ? 0 : (browserOnly ? -12 : 0) + (promotional ? -18 : 0);
}

export function rankGames<T extends { id: string; name: string; meta?: unknown; exactOnly?: boolean }>(
  games: T[], q: string, trustedQueryMatches: ReadonlySet<string> = new Set(),
): T[] {
  const intent = parseSearchIntent(q);
  const { title, platform, year, edition } = intent;
  const query = numberForm(expandedSearchTitle(title).expanded);
  const popularityWeight = Math.max(.05, Math.min(1, (15 - query.length) / 8));
  const unique = new Map<string, T>();
  for (const game of games) {
    const meta = game.meta as { label?: string; excludedFromSearch?: boolean; alternativeNames?: string[]; released?: string; platforms?: string[] } | undefined;
    if (game.exactOnly || meta?.excludedFromSearch ||
        !eligibleRelease(meta?.label, game.name)) continue;
    if (!unique.has(game.id) || game.meta) unique.set(game.id, game);
  }
  const ranked = [...unique.values()].map(game => {
    const meta = game.meta as { label?: string; alternativeNames?: string[]; released?: string; platforms?: string[]; igdbRatingCount?: number } | undefined;
    const match = Math.max(relevance(game.name, q), ...(meta?.alternativeNames || []).map(alias => relevance(alias, q)),
      trustedQueryMatches.has(game.id) ? 70 : 0);
    const ratingCount = meta?.igdbRatingCount ?? 0;
    const popularity = Math.min(18, Math.log10(1 + Math.max(0, ratingCount)) * 4.5);
    const exact = numberForm(game.name) === numberForm(title);
    const label = normalizeSearch(meta?.label || '');
    const wantedLabel = edition === 'original' ? ['main game', 'original release', 'game'].includes(label)
      : edition === 'remake' ? label === 'remake'
      : edition === 'remaster' ? label === 'remaster' : false;
    const knownEdition = ['main game', 'original release', 'game', 'remake', 'remaster'].includes(label);
    const editionScore = edition ? wantedLabel ? 42 : knownEdition ? -12 : 0 : 0;
    const releaseYear = /^\d{4}/.exec(meta?.released || '')?.[0];
    const yearScore = year ? releaseYear === year ? 42 : releaseYear ? -12 : 0 : 0;
    const platformScore = platform >= 0 ? platformMatch(meta, platform) ? 28 : -4 : 0;
    return { game, exact, match, score: match + searchQuality(game.name, game.meta, title) + popularity * popularityWeight + editionScore + yearScore + platformScore };
  }).filter(row => row.match > 0 && row.score > 0).sort((a, b) =>
    b.score - a.score || Number(b.exact) - Number(a.exact) ||
    Number(b.game.id.startsWith('igdb:')) - Number(a.game.id.startsWith('igdb:')) ||
    a.game.name.length - b.game.name.length || a.game.name.localeCompare(b.game.name));
  const titleKey = (game: T) => {
    const label = normalizeSearch((game.meta as { label?: string } | undefined)?.label || '');
    return numberForm(game.name) + (distinctEdition(label, '') ? ':' + label : '');
  };
  // Search can prefer catalog results over unqualified fallback titles without
  // treating independently cataloged releases with the same title as duplicates.
  const catalogTitles = new Set(ranked.flatMap(({ game }) =>
    /^igdb:[1-9]\d*$/.test(game.id) ? [titleKey(game)] : []));
  const displayedFallbacks = new Set<string>();
  return ranked.flatMap(({ game }) => {
    if (/^igdb:[1-9]\d*$/.test(game.id)) return [game];
    const key = titleKey(game);
    if (catalogTitles.has(key) || displayedFallbacks.has(key)) return [];
    displayedFallbacks.add(key);
    return [game];
  });
}
