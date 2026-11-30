import type { ActivityPost } from '../domain/models.js';
import { publicFeed } from './community-feed.js';
import { fs } from './profiles.js';

const counts = new Map<string, { expiry: number; request: Promise<number> }>();

export async function rankableReactions(posts: ActivityPost[]) {
  const rows: ActivityPost[] = [];
  for (let i = 0; i < posts.length; i += 8) {
    rows.push(...await Promise.all(posts.slice(i, i + 8).map(async post => {
      const id = post.postId!;
      let entry = counts.get(id);
      if (!entry || Date.now() >= entry.expiry) {
        const request = fs.getCountFromServer(fs.collection(fs.doc(publicFeed, id), 'reactions'))
          .then(snapshot => snapshot.data().count);
        entry = { expiry: Infinity, request };
        counts.set(id, entry);
        const current = entry;
        void request.then(() => { current.expiry = Date.now() + 60000; }, () => {
          if (counts.get(id) === current) counts.delete(id);
        });
      }
      return { ...post, feedLikes: await entry.request };
    })));
  }
  while (counts.size > 300) counts.delete(counts.keys().next().value!);
  return rows;
}
