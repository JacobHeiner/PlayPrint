import type { ActivityPost } from './models.js';

export const reviewWeek = 7 * 24 * 60 * 60 * 1000;

export function newest(a: ActivityPost, b: ActivityPost) {
  return b.time - a.time || (a.postId! < b.postId! ? 1 : a.postId === b.postId ? 0 : -1);
}

export function friendsOrder(rows: ActivityPost[], own: ActivityPost[] = [], more = false) {
  const authors = new Set<string>();
  const seen = new Set<string>();
  const latest: ActivityPost[] = [];
  const older: ActivityPost[] = [];
  for (const row of [...rows].sort(newest)) {
    if (row.postId && seen.has(row.postId)) continue;
    if (row.postId) seen.add(row.postId);
    const author = row.authorId!;
    (authors.has(author) ? older : latest).push(row);
    authors.add(author);
  }
  const last = older.at(-1);
  const newestOwn = [...own].sort(newest).slice(0, 1);
  const visibleOwn = more ? newestOwn.filter(row => last && newest(row, last) <= 0) : newestOwn;
  return { latest, older: [...older, ...visibleOwn].sort(newest) };
}

export function additionalFriendReviews(
  latest: ActivityPost[], older: ActivityPost[], now: number,
) {
  const cutoff = now - 48 * 60 * 60 * 1000;
  const eligible = new Set(latest.filter(row => row.authorId && row.time >= cutoff && row.time <= now)
    .map(row => row.authorId));
  const groups = new Map<string, ActivityPost[]>();
  const seen = new Set(latest.map(row => row.postId));
  for (const row of older) {
    const author = row.authorId;
    if (!author || row.local || row.type !== 'review' || !row.postId ||
        !eligible.has(author) || seen.has(row.postId) || row.time < cutoff || row.time > now) continue;
    seen.add(row.postId);
    const group = groups.get(author);
    if (group) group.push(row);
    else groups.set(author, [row]);
  }
  return groups;
}

export function filterUnseenAdditionalReviews(
  groups: Map<string, ActivityPost[]>,
  isUnseen: (post: ActivityPost) => boolean,
) {
  return new Map([...groups].flatMap(([author, rows]) => {
    const unseen = rows.filter(isUnseen);
    return unseen.length ? [[author, unseen] as const] : [];
  }));
}

export function popularOrder(cutoff: number) {
  return (a: ActivityPost, b: ActivityPost) =>
    Number(b.time >= cutoff) - Number(a.time >= cutoff) ||
    (b.feedLikes ?? 0) - (a.feedLikes ?? 0) || newest(a, b);
}

export function globalRecentReviews(rows: ActivityPost[], now: number) {
  const ordered = [...rows].sort(newest);
  const heads = new Map<string, ActivityPost>();
  const older: ActivityPost[] = [];
  for (const row of ordered) {
    if (!row.authorId || row.type !== 'review' || row.local) continue;
    if (heads.has(row.authorId)) older.push(row);
    else heads.set(row.authorId, row);
  }
  const groups = additionalFriendReviews([...heads.values()], older, now);
  const grouped = new Set([...groups.values()].flatMap(group => group.map(row => row.postId)));
  return { primary: ordered.filter(row => !grouped.has(row.postId)), groups };
}
