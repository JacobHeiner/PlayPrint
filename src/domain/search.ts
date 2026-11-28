// Search normalization is deliberately separate from persistent game identity.
export const normalizeSearch = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const aliases = new Map(Object.entries({
  botw: 'breath of the wild', totk: 'tears of the kingdom', oot: 'ocarina of time',
  ww: 'wind waker', windwaker: 'wind waker', wimd: 'wind',
  rdr2: 'red dead redemption 2', 'red ded 2': 'red dead redemption 2',
  nms: 'no mans sky', 'zelda ww': 'wind waker'
}));
export function searchQueries(q: string): string[] {
  const n = normalizeSearch(q);
  const expanded = aliases.get(n) || n.split(' ').map(w => aliases.get(w) || w).join(' ');
  const words = expanded.split(' ').filter(w => !['the','of','a','and'].includes(w));
  const fallback = words.filter(w => w.length >= 3).sort((a,b) => b.length-a.length)[0];
  return [...new Set([expanded !== n ? expanded : q.trim(), q.trim(), fallback].filter((x): x is string => Boolean(x)))].slice(0,3);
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
  const n=normalizeSearch(name), raw=normalizeSearch(q);
  const s=normalizeSearch(searchQueries(q)[0] || '');
  if(!s) return 0;
  if(n===raw || n===s) return 100;
  if(n.replace(/ /g,'')===s.replace(/ /g,'')) return 98;
  const subtitle=normalizeSearch(name.split(':').slice(1).join(':')).replace(/^the /,'');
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
  return (['main game','original release','game','remake','remaster'].includes(type)) &&
    !/\b(fan game|fan remake|fan project|unofficial remake|unreal engine|virtual console|randomizers?|randomiser[s]?|rom hacks?|rom modifications?|rom mods?|fan mods?|fan made|fanmade|unofficial mod|expansion disk|expansion disc|tech demo|translation patch|fan translation)\b/i.test(name) &&
    !/\bocarina of time\s*[-:]\s*gold quest\b|\btwilight princess multiplayer\b/i.test(name) &&
    !/\((?:spanish|dutch|french|german|italian|japanese|english|european|usa|japan|europe|español|nederlands)(?: version| edition)?\)\s*$/i.test(name);
}
export function rankGames<T extends {id: string; name: string; meta?: unknown}>(games: T[],q: string): T[] {
  const unique=new Map<string,T>();
  for(const g of games) {
    const label = (g.meta as {label?: string} | undefined)?.label || '';
    if (!eligibleRelease(label || (/^game-\d+$/.test(g.id) ? 'Main Game' : ''),g.name)) continue;
    if(!unique.has(g.id) || g.meta) unique.set(g.id,g);
  }
  const titles = new Map<string,T>();
  for (const g of unique.values()) {
    const label = normalizeSearch((g.meta as {label?: string} | undefined)?.label || '');
    const key = normalizeSearch(g.name) + (['remake','remaster'].includes(label) ? ':'+label : '');
    const old = titles.get(key);
    if (!old || (!old.id.startsWith('igdb:') && g.id.startsWith('igdb:'))) titles.set(key,g);
  }
  return [...titles.values()].map(g=>({g,score:relevance(g.name,q)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score || a.g.name.length-b.g.name.length || a.g.name.localeCompare(b.g.name)).map(x=>x.g);
}
