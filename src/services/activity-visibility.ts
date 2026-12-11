import { coalesceRead } from '../state/in-flight.js';
import { session } from './runtime.js';
import { errorCode } from './firebase-types.js';
import { readSupersededPlayingIds, sharedActivityWithoutHours } from './activity-sync.js';
import { readPrimaryGame } from '../domain/primary-game.js';
import type { ActivityPost } from '../domain/models.js';
import type { Firestore, FirestoreApi } from './firebase-types.js';
import { audienceOf, type Audience } from './profile-sections.js';

export type ActivitySection = 'reviews' | 'activity';

const rulesAvailable = new WeakSet<Firestore>();
const pendingRuleChecks = new WeakMap<Firestore, Map<string, Promise<boolean>>>();

export function activityVisibilitySignal(fs: FirestoreApi, db: Firestore) {
  return fs.doc(db, 'apps', 'playprint', 'featureRules', 'activityVisibility');
}

export async function activityVisibilityAvailable(fs: FirestoreApi, db: Firestore) {
  if (rulesAvailable.has(db)) return true;
  let pending = pendingRuleChecks.get(db);
  if (!pending) pendingRuleChecks.set(db, pending = new Map());
  return coalesceRead(pending, 'activityVisibility', async () => {
    try {
      await fs.getDocFromServer(activityVisibilitySignal(fs, db));
      rulesAvailable.add(db);
      return true;
    } catch (error) {
      if (errorCode(error) === 'permission-denied') return false;
      throw error;
    }
  });
}

type ActivityAudience = { audience: Audience; moving: boolean; primaryGame?: NonNullable<ReturnType<typeof readPrimaryGame>>; supersededPlayingIds?: ReadonlySet<string> };
const pendingAudiences = new WeakMap<Firestore, Map<string, Promise<ActivityAudience>>>();
export function readActivityAudience(fs: FirestoreApi, db: Firestore, uid: string, name: ActivitySection) {
  const viewer = session.uid;
  const read = async () => {
    if (session.uid !== viewer) throw new Error('Account changed');
    const data = (await fs.getDocFromServer(activitySectionRef(fs, db, uid, name))).data();
    if (session.uid !== viewer) throw new Error('Account changed');
    const audience = audienceOf(data?.audience);
    const moving = data?.content?.moving === true;
    const visibleActivity = name === 'activity' && audience !== 'private' && !moving;
    const marker = visibleActivity ? readPrimaryGame(data?.content?.primaryGame) : null;
    const blocked = visibleActivity ? readSupersededPlayingIds(data?.content?.supersededPlayingIds) : undefined;
    return { audience, moving, ...(marker ? { primaryGame: marker } : {}), ...(blocked?.size ? { supersededPlayingIds: blocked } : {}) };
  };
  if (!db || typeof db !== 'object') return read();
  let pending = pendingAudiences.get(db);
  if (!pending) pendingAudiences.set(db, pending = new Map());
  return coalesceRead(pending, JSON.stringify([viewer, uid, name]), read);
}

export async function readProtectedActivity(fs: FirestoreApi, db: Firestore, uid: string, name: ActivitySection) {
  const archive = fs.collection(activitySectionRef(fs, db, uid, name), 'posts');
  try {
    const snapshot = await fs.getDocsFromServer(archive);
    return snapshot.docs.map(doc => ({ ...sharedActivityWithoutHours(doc.data()), postId: doc.id }) as ActivityPost);
  } catch (error) {
    if (errorCode(error) === 'permission-denied') return [];
    throw error;
  }
}

export function activitySectionRef(fs: FirestoreApi, db: Firestore, uid: string, name: ActivitySection) {
  return fs.doc(db, 'apps', 'playprint', 'profileSections', uid, 'sections', name);
}

export async function migrateActivityAudience(
  fs: FirestoreApi, db: Firestore, uid: string, name: ActivitySection, audience: Audience,
) {
  const settings = activitySectionRef(fs, db, uid, name);
  const profile = fs.doc(db, 'apps', 'playprint', 'profiles', uid);
  const feed = fs.collection(db, 'apps', 'playprint', 'activity');
  const archive = fs.collection(settings, 'posts');

  // Claim the migration and stop previous app versions from publishing more
  // public data while the public collection is being drained.
  const start = await fs.runTransaction(db, async transaction => {
    const current = (await transaction.get(settings)).data();
    if (current?.content?.moving && current.audience !== audience) {
      throw Error('Finish the pending visibility change first.');
    }
    if (!current?.content?.moving && (current?.audience ?? 'public') === audience) return false;
    const publishedProfile = name === 'reviews' && audience !== 'public' ? await transaction.get(profile) : null;
    transaction.set(settings, { audience, content: { ...(name === 'activity' ? current?.content : {}), moving: true } });
    if (publishedProfile?.exists()) transaction.update(profile, { reviewCount: 0, reviewSummary: [], artwork: '' });
    return true;
  });
  if (!start) return;

  const restoring = audience === 'public';
  const source = restoring ? archive : fs.query(feed,
    fs.where('authorId', '==', uid), fs.where('type', '==', name === 'reviews' ? 'review' : 'status'));
  const pageSize = 50;
  for (;;) {
    const page = await fs.getDocsFromServer(fs.query(source, fs.limit(pageSize)));
    if (page.empty) break;
    for (const candidate of page.docs) {
      await fs.runTransaction(db, async transaction => {
        const current = (await transaction.get(settings)).data();
        if (!current?.content?.moving || current.audience !== audience) return;
        const published = fs.doc(feed, candidate.id);
        const protectedPost = fs.doc(archive, candidate.id);
        const from = restoring ? protectedPost : published;
        const to = restoring ? published : protectedPost;
        const old = await transaction.get(from);
        if (!old.exists()) return;
        const destination = await transaction.get(to);
        const marker = fs.doc(db, 'apps', 'playprint', 'activityVisibility', candidate.id);
        if (!destination.exists()) {
          const data = sharedActivityWithoutHours(old.data());
          // Older public reviews predate the separate calculated and final scores.
          if (restoring && data.type === 'review' && data.finalScore == null) {
            transaction.set(to, { ...data, calculatedScore: data.score, personalAdjustment: 0, finalScore: data.score });
          } else {
            transaction.set(to, data);
          }
        }
        if (restoring) transaction.delete(marker);
        else transaction.set(marker, { authorId: uid, section: name });
        transaction.delete(from);
      });
    }
    const latest = (await fs.getDocFromServer(settings)).data();
    if (!latest?.content?.moving || latest.audience !== audience) return;
  }

  await fs.runTransaction(db, async transaction => {
    const current = (await transaction.get(settings)).data();
    if (current?.content?.moving && current.audience === audience) {
      const content = name === 'activity' ? { ...current.content } : {};
      delete content.moving;
      transaction.set(settings, { audience, content });
      transaction.set(activityVisibilitySignal(fs, db), { changedAt: fs.serverTimestamp() });
    }
  });
}
