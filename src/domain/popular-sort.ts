import type { ActivityPost } from './models.js';
import { newest, reviewWeek } from './feed-order.js';
import { groups } from './scoring.js';

export const categoryIcons = [
  ['gamepad', 'settings', 'joystick', 'swords', 'map', 'trend'],
  ['layers', 'book', 'users', 'globe', 'shapes', 'repeat'],
  ['eye', 'palette', 'music', 'headphones', 'gauge', 'grid'],
];

export const popularSorts = [
  { key: 'reactions', label: 'Most reactions', icon: 'trend' },
  { key: 'score', label: 'Overall score', icon: 'gauge' },
  { key: 'overall', label: 'Overall Experience', icon: 'gamepad' },
  ...groups.map((group, i) => ({ key: 'group:' + i, label: group.name, icon: categoryIcons[i][0] })),
  ...groups.flatMap((group, i) => group.items.map((label, j) =>
    ({ key: 'item:' + i + ':' + j, label, icon: categoryIcons[i][j] }))),
];

export function reactionOrder(a: ActivityPost, b: ActivityPost) {
  return (b.feedLikes ?? 0) - (a.feedLikes ?? 0) || newest(a, b);
}

function categoryRating(post: ActivityPost, key: string) {
  const [type, group, item] = key.split(':');
  const section = post.breakdown?.groups?.[Number(group)];
  const ratedGroup = typeof section?.direct === 'number' || section?.items?.some(value => typeof value === 'number');
  const rating = type === 'score' ? post.score : type === 'overall' ? post.breakdown?.overall :
    type === 'group' ? (ratedGroup ? section?.rate : null) : section?.items?.[Number(item)];
  return typeof rating === 'number' && Number.isFinite(rating) ? rating : null;
}

export function qualifiesForPopularUpdate(post: ActivityPost, sort: string, now: number) {
  return post.time >= now - reviewWeek && (sort === 'reactions' || categoryRating(post, sort) !== null);
}

export function categoryOrder(rows: ActivityPost[], key: string) {
  return rows.flatMap(post => {
    const rating = categoryRating(post, key);
    return rating === null ? [] : [{ post, rating }];
  }).sort((a, b) => b.rating - a.rating || newest(a.post, b.post)).map(row => row.post);
}
