import type { ActivityPost } from './models.js';
import { groups } from './scoring.js';

export type ExploreCategory = 'awarded' | 'trending' | 'music' | 'story' | 'gems';

export interface ExploreResult {
  id: string;
  name: string;
  value: number;
  count: number;
  rank: number;
}

export class ExploreReviews {
  private games = new Map<string, Map<string, ActivityPost>>();
  private reviewers = new Set<string>();

  add(post: ActivityPost) {
    if (post.type !== 'review' || !post.gameId || !post.authorId || !Number.isFinite(post.time)) return;
    const reviews = this.games.get(post.gameId) ?? new Map<string, ActivityPost>();
    const previous = reviews.get(post.authorId);
    if (!previous || post.time > previous.time) reviews.set(post.authorId, post);
    this.games.set(post.gameId, reviews);
    this.reviewers.add(post.authorId);
  }

  results(category: ExploreCategory, popularity: (id: string) => number | undefined, now = Date.now()) {
    const rows: ExploreResult[] = [];
    // Allow more local reviews as the community grows, but sublinearly.
    const maxGemReviews = Math.max(5, Math.ceil(Math.sqrt(this.reviewers.size) / 2));
    const item = category === 'music' ? 'Music' : 'Story';
    const group = groups.findIndex(group => group.items.includes(item));
    const index = groups[group].items.indexOf(item);
    const cutoff = now - 30 * 86_400_000;

    for (const [id, reviews] of this.games) {
      const posts = [...reviews.values()];
      const name = posts.find(post => post.name)?.name || id;
      let count = posts.length;
      let value = 0;
      let rank: number | undefined;

      if (category === 'awarded') {
        value = posts.reduce((sum, post) => sum + (Number(post.breakdown?.bonus) || 0), 0);
      } else if (category === 'trending') {
        value = posts.filter(post => post.time >= cutoff).length;
      } else {
        const scores = posts.map(post => category === 'gems'
          ? post.score
          : post.breakdown?.groups?.[group]?.items?.[index])
          .filter((score): score is number => typeof score === 'number' && Number.isFinite(score));
        count = scores.length;
        if (!count) continue;
        value = scores.reduce((sum, score) => sum + score, 0) / count;
        if (category === 'gems') {
          if (value < 80 || posts.length > maxGemReviews) continue;
          const ratings = popularity(id);
          // An IGDB count supplies evidence of low exposure. Missing counts
          // remain eligible for metadata lookup, but cannot establish obscurity.
          if (ratings === undefined || ratings >= 250) continue;
          const confidence = count / (count + 2);
          rank = 80 + (value - 80) * confidence - 2.5 * Math.log10(1 + ratings);
        }
      }
      if (value > 0 || ((category === 'music' || category === 'story') && count)) {
        rows.push({ id, name, value, count, rank: rank ?? value });
      }
    }

    return rows.sort((a, b) => b.rank - a.rank || b.value - a.value || b.count - a.count ||
      a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  }
}
