import type { ReviewDraft, ScoreLeaf, ScoreResult } from './models.js';

export const groups = [
  {
    name: 'Gameplay',
    color: '#3478bb',
    items: ['Enjoyment', 'Mechanics', 'Controls', 'Challenge', 'Level Design', 'Progression'],
  },
  {
    name: 'Content',
    color: '#b66b34',
    items: ['Depth', 'Story', 'Characters', 'Worldbuilding', 'Variety', 'Replayability'],
  },
  {
    name: 'Presentation',
    color: '#268b78',
    items: ['Visuals', 'Art Direction', 'Music', 'Sound Design', 'Performance', 'Menus & UI'],
  },
];

export const colors = ['#292929', '#c53030', '#dc651c', '#c29515', '#709b32', '#16834c'];

export const labels = [
  'Complete failure',
  'Very poor',
  'Below average',
  'Average',
  'Exceptional',
  'Flawless',
];

export const importance = [
  'Not important',
  'Slightly important',
  'Important',
  'Very important',
  'Extremely important',
];

export const descriptions: Readonly<Record<string, string>> = {
  'Overall Experience': 'The quality of the game as a complete experience.',
  Gameplay: 'The quality of playing and interacting with the game.',
  Enjoyment: 'How fun, engaging and satisfying the game is to play.',
  Mechanics: 'The quality and effectiveness of the gameplay ideas, abilities, rules and systems.',
  Controls: 'How intuitive, responsive and comfortable the game is to control.',
  Challenge: 'The quality of the difficulty, balance and challenges presented.',
  'Level Design': 'How well the playable spaces are designed and structured.',
  Progression: 'The quality of advancement, rewards and development throughout the game.',
  Content: 'The quality of the content, ideas, story and world within the game.',
  Depth: 'How well the game develops its ideas through meaningful layers, discoveries and possibilities.',
  Story: 'The quality of the narrative and how it is told.',
  Characters: 'The quality of the characters, their personalities and development.',
  Worldbuilding: 'The quality of the setting, lore, history, environmental storytelling and detail.',
  Variety: 'How well the game provides different experiences without becoming repetitive.',
  Replayability: 'How rewarding and engaging it is to revisit or replay the game.',
  Presentation: 'The visual, audio and technical quality of the game.',
  Visuals: 'The quality of graphics, lighting, textures, animations and visual effects.',
  'Art Direction': 'The quality and consistency of the artistic identity and visual style.',
  Music: 'The quality and effectiveness of the soundtrack.',
  'Sound Design': 'The quality of sound effects, ambient audio and voice acting.',
  Performance: 'The quality of stability, frame rate, optimization and technical reliability.',
  'Menus & UI': 'The quality of menus, navigation and the presentation of information.',
};

export const num = (value: unknown): value is number => typeof value === 'number';

export function val(k: string, x: ReviewDraft) {
  if (k === 'o') return x.overall;
  if (k[0] === 'g') return x.direct[+k[1]];
  let [i, j] = k.slice(1).split(':').map(Number);
  return x.details[i][j];
}

export const name = (k: string) =>
  k === 'o'
    ? 'Overall Experience'
    : k[0] === 'g'
      ? groups[+k[1]].name
      : groups[+k[1]].items[+k.split(':')[1]];

export function activeKeys(x: ReviewDraft) {
  if (!x.deep) return ['o'];
  return groups.flatMap((q, i) =>
    x.expanded[i]
      ? x.details[i].every((v) => v === null)
        ? [`g${i}`]
        : q.items.map((_, j) => `d${i}:${j}`)
      : [`g${i}`],
  );
}

export const bonus = (x: ReviewDraft) =>
  !x.deep && x.ppNewFlow
    ? Math.max(0, Math.min(2, x.quickBonus || 0))
    : Math.min(
        2,
        activeKeys(x).reduce((s, k) => s + (val(k, x) === 5 && x.awards[k] ? 1 : 0), 0),
      );

export function normalize(x: ReviewDraft) {
  let n = 0;
  for (let k of activeKeys(x)) {
    if (val(k, x) === 5 && x.awards[k]) {
      x.awards[k] = n < 2 ? 1 : 0;
      n += Number(x.awards[k]);
    }
  }
}

// Scoring engine: weighted leaves, exclusions, estimates and bonuses.
export function calc(x: ReviewDraft): ScoreResult {
  let raw = x.weights.every((w) => w === 0) ? [1, 1, 1] : x.weights,
    leaves: ScoreLeaf[] = [];
  if (!x.deep) {
    let s = num(x.overall) ? Math.round(x.overall * 20) : null;
    return {
      base: s,
      score: s === null ? null : s + bonus(x),
      groups: groups.map(() => ({ max: 0, earned: 0, known: false, rate: null, parts: [] })),
    };
  }
  groups.forEach((q, i) => {
    if (x.expanded[i] && !(x.direct[i] === 'NA' && x.details[i].every((v) => v === null)))
      q.items.forEach((_, j) => {
        let v = x.details[i][j];
        if (v !== 'NA')
          leaves.push({
            i,
            j,
            w: raw[i] / 6,
            v,
            estimate: v === null ? (num(x.direct[i]) ? x.direct[i] : null) : v,
          });
      });
    else if (x.direct[i] !== 'NA')
      leaves.push({ i, j: -1, w: raw[i], v: x.direct[i], estimate: x.direct[i] });
  });
  let den = leaves.reduce((s, l) => s + l.w, 0),
    fallback = num(x.overall) ? x.overall : null,
    rated = leaves.filter((l) => num(l.estimate) && l.w > 0),
    rw = rated.reduce((s, l) => s + l.w, 0),
    inferred = rw ? rated.reduce((s, l) => s + l.w * (l.estimate as number), 0) / rw : fallback,
    provisional = leaves.map((l) => ({ ...l, r: num(l.estimate) ? l.estimate : fallback }));
  let result = groups.map((q, i) => {
    let a = provisional.filter((l) => l.i === i),
      max = den ? a.reduce((s, l) => s + (l.w / den) * 100, 0) : 0,
      earned = den ? a.reduce((s, l) => s + (num(l.r) ? (((l.r / 5) * l.w) / den) * 100 : 0), 0) : 0,
      known = a.some((l) => num(l.r) && l.w > 0);
    return {
      max,
      earned,
      known,
      rate: max && known ? (earned / max) * 5 : null,
      parts: a.map((l) => ({
        j: l.j,
        max: den ? (l.w / den) * 100 : 0,
        earned: den && num(l.r) ? (((l.r / 5) * l.w) / den) * 100 : 0,
        actual: l.v,
        estimate: l.r,
      })),
    };
  });
  let earned = result.reduce((s, q) => s + q.earned, 0),
    base = den && provisional.some((l) => num(l.r) && l.w > 0) ? earned : null;
  return { base, score: base === null ? null : Math.min(100, base) + bonus(x), groups: result };
}

export const calculatedScore = (x: ReviewDraft) => calc(x).score;

export function personalAdjustment(x: ReviewDraft) {
  const value = x.personalAdjustment;
  return typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0;
}

export function finalScore(x: ReviewDraft) {
  const calculated = calculatedScore(x);
  if (calculated === null) return null;
  if (x.personalAdjustment === undefined) return calculated;
  return Math.max(0, Math.min(100, Math.round(calculated) + personalAdjustment(x)));
}

// Existing consumers use score() for the official overall score. Legacy reviews
// without adjustment data retain their original calculated score.
export const score = (x: ReviewDraft) => finalScore(x);

export function storeScoreValues<T extends ReviewDraft>(x: T): T {
  const calculated = calculatedScore(x);
  if (calculated === null) return x;
  const hadAdjustment = typeof x.personalAdjustment === 'number';
  const adjustment = personalAdjustment(x);
  x.calculatedScore = calculated;
  if (hadAdjustment) {
    x.personalAdjustment = adjustment;
    x.finalScore = Math.max(0, Math.min(100, Math.round(calculated) + adjustment));
  } else x.finalScore = calculated;
  return x;
}

export const tier = (s: number | null) =>
  s === null ? 'N/A' : s >= 95 ? 'S' : s >= 80 ? 'A' : s >= 70 ? 'B' : s >= 60 ? 'C' : s >= 40 ? 'D' : 'F';

export function balanced(a: number[], total = Math.round(a.reduce((x, y) => x + y, 0))) {
  let b = a.map(Math.floor),
    order = a.map((v, i) => i).sort((i, j) => a[j] - b[j] - (a[i] - b[i]) || i - j);
  for (let k = 0; k < total - b.reduce((x, y) => x + y, 0); ) {
    break;
  }
  let left = total - b.reduce((x, y) => x + y, 0);
  for (let k = 0; k < left; k++) b[order[k % order.length]]++;
  return b;
}

export function displayGroups(x: ReviewDraft) {
  let z = calc(x),
    w = x.weights.every((v) => v === 0) ? [1, 1, 1] : x.weights,
    t = w.reduce((a, b) => a + b, 0);
  return x.deep ? z.groups : w.map((v) => ({ earned: ((z.base ?? 0) * v) / t, max: (100 * v) / t }));
}

export function displayEarned(x: ReviewDraft) {
  return balanced(
    displayGroups(x).map((z) => z.earned),
    Math.round(calc(x).base ?? 0),
  );
}

export function displayMax(x: ReviewDraft) {
  return balanced(displayGroups(x).map((z) => z.max));
}

export function pp632Title(n: string) {
  return [...String(n).toUpperCase()].reduce(
    (a, c, i) => a + (c >= 'A' && c <= 'Z' ? (c.charCodeAt(0) - 64) * (i + 1) : 0),
    0,
  );
}

export function pp670Average(a: number[]) {
  return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
}
