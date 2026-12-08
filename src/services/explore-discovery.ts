import { discoveryActivity, discoveryWindow, rankDiscoveryActivity,
  type DiscoveryActivity } from '../domain/explore-discovery.js';
import { canVerifyGameIdentity, catalogCanonicalId, recoverGameMetadata } from './catalog.js';
import { correctedReviewDisplayGameId } from '../domain/game-reviews.js';
import type { ActivityPost } from '../domain/models.js';
import { activitySectionRef, readActivityAudience, type ActivitySection } from './activity-visibility.js';
import { errorCode, type CollectionReference, type FirestoreApi } from './firebase-types.js';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';

export const discoverySampling = { communityPosts: 72, publicAudiences: 24, reactionPosts: 9,
  reactionDocs: 6, friends: 6, eachFriendSection: 8, concurrency: 6, identityChecks: 4 } as const;
type Relation = 'followed' | 'mutual' | null;
type View = { active: () => boolean; viewer?: string; friends: readonly string[]; relation: (uid: string) => Relation };
type Snapshot = QueryDocumentSnapshot<DocumentData>;

function activityPost(doc: Snapshot) { return { ...doc.data(), postId: doc.id } as ActivityPost; }
function sectionFor(post: Pick<ActivityPost, 'type'>): ActivitySection { return post.type === 'review' ? 'reviews' : 'activity'; }
function groupKey(uid: string, section: ActivitySection) { return JSON.stringify([uid, section]); }
async function inDiscoveryGroups<T, R>(items: readonly T[], active: () => boolean, work: (item: T) => Promise<R>) {
  const values: R[] = [];
  for (let i = 0; i < items.length && active(); i += discoverySampling.concurrency) {
    values.push(...await Promise.all(items.slice(i, i + discoverySampling.concurrency).map(work)));
  }
  return values;
}

export async function loadExploreDiscovery(fs: FirestoreApi, feed: CollectionReference, view: View, now = Date.now()) {
  const db = feed.firestore;
  // Canonical game identity is a discovery projection only. A review's
  // document ID still identifies its reaction subcollection and interactions.
  const forDiscovery = (rows: readonly DiscoveryActivity[]) => rows.map(row => {
    const gameId = correctedReviewDisplayGameId(row) || catalogCanonicalId(row.gameId!, row.name);
    return gameId === row.gameId ? row : { ...row, gameId };
  });
  // A candidate can be below the carousel cutoff, or its legacy cover may
  // already load without running lazy artwork recovery. Verify a few plausible
  // aliases from the authorized sample without holding up the shelves.
  const warming = new Set<string>();
  const warmIdentities = (rows: readonly DiscoveryActivity[]) => {
    for (const row of rows) {
      if (!view.active() || warming.size >= discoverySampling.identityChecks) break;
      if (!row.gameId || !row.name || warming.has(row.gameId) || !canVerifyGameIdentity(row.gameId, row.name)) continue;
      warming.add(row.gameId);
      void recoverGameMetadata(row.gameId, row.name).catch(() => undefined);
    }
  };
  // Absence or a privacy denial is not the same as a failed network/index read.
  let communityUnavailable = false;
  let friendsUnavailable = false;
  const section = async (uid: string, type: ActivitySection, onFailure: () => void) => {
    if (!view.active()) return null;
    try {
      const result = await readActivityAudience(fs, db, uid, type);
      return !result.moving && result.audience !== 'private' && view.active() ? result.audience : null;
    } catch (error) {
      if (errorCode(error) !== 'permission-denied') onFailure();
      return null;
    }
  };
  const dateFilters = [fs.where('time', '>=', now - discoveryWindow), fs.where('time', '<=', now), fs.orderBy('time', 'desc')];
  const recent = (docs: readonly Snapshot[]) => docs.flatMap(doc => {
    const item = discoveryActivity(activityPost(doc), now);
    return item ? [item] : [];
  });
  async function communitySample() {
    const raw = await fs.getDocsFromServer(fs.query(feed, ...dateFilters, fs.limit(discoverySampling.communityPosts)));
    if (!view.active()) return [];
    const rows = recent(raw.docs);
    const candidates = new Map<string, { uid: string; type: ActivitySection }>();
    for (const post of rows) {
      const type = sectionFor(post);
      const key = groupKey(post.authorId!, type);
      if (!candidates.has(key) && candidates.size < discoverySampling.publicAudiences) candidates.set(key, { uid: post.authorId!, type });
    }
    const authorized = new Set((await inDiscoveryGroups([...candidates], view.active, async ([key, { uid, type }]) =>
      await section(uid, type, () => { communityUnavailable = true; }) === 'public' ? key : null)).filter(key => key !== null));
    const publicRows = rows.filter(row => authorized.has(groupKey(row.authorId!, sectionFor(row))));
    return publicRows;
  }
  async function withReactions(publicRows: readonly DiscoveryActivity[]) {
    const used = new Set<string>();
    const reactionCandidates = publicRows.filter(row => {
      const key = JSON.stringify([row.authorId, row.gameId]);
      if (row.kind !== 'review' || used.has(key)) return false;
      used.add(key);
      return true;
    }).slice(0, discoverySampling.reactionPosts);
    const counts = new Map(await inDiscoveryGroups(reactionCandidates, view.active, async row => {
      try {
        const query = fs.query(fs.collection(fs.doc(feed, row.postId!), 'reactions'),
          fs.where('createdAt', '>=', new Date(now - discoveryWindow)), fs.where('createdAt', '<=', new Date(now)),
          fs.limit(discoverySampling.reactionDocs));
        const count = (await fs.getCountFromServer(query)).data().count;
        return [row.postId, count] as const;
      } catch { return [row.postId, 0] as const; }
    }));
    return view.active() ? publicRows.map(row => ({ ...row, recentReactions: counts.get(row.postId) })) : [];
  }
  async function friendSample(publicRows: readonly DiscoveryActivity[]) {
    if (!view.viewer || !view.active()) return [];
    const followed = new Set(view.friends.filter(uid => uid !== view.viewer && view.relation(uid)));
    const preferred = publicRows.flatMap(row => followed.has(row.authorId!) ? [row.authorId!] : []);
    const friends = [...new Set([...preferred, ...followed])].slice(0, discoverySampling.friends);
    const accepted = await inDiscoveryGroups(friends.flatMap(uid => (['reviews', 'activity'] as const)
      .map(type => ({ uid, type }))), view.active, async ({ uid, type }) => {
      const allowed = (audience: 'public' | 'friends') => view.active() &&
        (audience === 'public' ? !!view.relation(uid) : view.relation(uid) === 'mutual');
      const fail = () => { friendsUnavailable = true; };
      const initial = await section(uid, type, fail);
      if (!initial || !allowed(initial)) return [];
      const kind = type === 'reviews' ? 'review' : 'status';
      try {
        const source = initial === 'friends' ? fs.collection(activitySectionRef(fs, db, uid, type), 'posts') : feed;
        const filters = initial === 'public' ? [fs.where('authorId', '==', uid), fs.where('type', '==', kind)] : [];
        const page = await fs.getDocsFromServer(fs.query(source, ...filters, ...dateFilters, fs.limit(discoverySampling.eachFriendSection)));
        if (!allowed(initial) || await section(uid, type, fail) !== initial || !allowed(initial)) return [];
        return recent(page.docs).filter(post => post.authorId === uid && post.type === kind)
          .map(post => ({ post, audience: initial }));
      } catch (error) {
        if (errorCode(error) !== 'permission-denied') fail();
        return [];
      }
    });
    return view.active() ? accepted.flat().filter(({ post, audience }) =>
      audience === 'public' ? !!view.relation(post.authorId!) : view.relation(post.authorId!) === 'mutual')
      .map(({ post }) => post) : [];
  }
  let community: DiscoveryActivity[] = [];
  try { community = await communitySample(); }
  catch { communityUnavailable = true; }
  // Friend candidate ordering only needs authorized public posts, not reaction
  // counts. Overlap those two independent phases without changing either sample.
  warmIdentities(community);
  const [counted, friends] = await Promise.all([withReactions(forDiscovery(community)), friendSample(community).then(rows => {
    warmIdentities(rows);
    return rows;
  })]);
  if (!view.active()) return { community: [], friends: [], unavailable: false };
  // Keep only this bounded, already authorized sample for local reranking
  // when artwork hydration proves a legacy alias. No new Firestore reads.
  const rankVerifiedIdentities = () => ({
    community: rankDiscoveryActivity(forDiscovery(counted), 'community', now),
    friends: rankDiscoveryActivity(forDiscovery(friends), 'friends', now),
  });
  return { ...rankVerifiedIdentities(), rankVerifiedIdentities,
    unavailable: communityUnavailable, friendsUnavailable };
}
