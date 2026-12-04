import { errorCode } from './firebase-types.js';
import { emptyAchievementState } from '../domain/achievement-engine.js';
import { buildPublicAchievementSnapshot } from '../domain/achievement-presentation.js';
export const backlogKey = 'playprint.backlog.v1';
export const profileSections = {
    backlog: { label: 'Backlog', key: backlogKey },
    tierLists: { label: 'Tier Lists', key: 'playprint.tierlists.v6' },
    gameShelf: { label: 'Game Shelf', key: 'playprint.collections.v6' },
    statistics: { label: 'Statistics', key: '' },
    achievements: { label: 'Achievements', key: '' },
};
export const collectionSections = ['backlog', 'tierLists', 'gameShelf'];
export const visibilitySections = Object.keys(profileSections);
export const audiences = ['private', 'friends', 'public'];
function section(fs, db, uid, name) {
    return fs.doc(db, 'apps', 'playprint', 'profileSections', uid, 'sections', name);
}
export function audienceOf(value) {
    if (value == null)
        return 'public';
    return audiences.find(audience => {
        if (Array.isArray(value))
            return value.includes(audience);
        if (typeof value === 'object')
            return value[audience] === true;
        return audience === value;
    }) ?? 'private';
}
function gameIds(raw) {
    if (!Array.isArray(raw))
        return [];
    return [...new Set(raw.flatMap(item => {
            const id = typeof item === 'string' ? item : item?.gameId || item?.id;
            return typeof id === 'string' && id.length > 0 && id.length <= 300 ? [id] : [];
        }))];
}
export function sharedLists(name, value) {
    if (name === 'backlog')
        return [];
    if (!Array.isArray(value))
        return [];
    return value.flatMap(entry => {
        if (name === 'tierLists' && entry?._legacyPrivate === true)
            return [];
        if (typeof entry?.name !== 'string')
            return [];
        const title = entry.name.slice(0, 160);
        return [{
                title,
                groups: name === 'gameShelf'
                    ? [{ label: '', games: gameIds(entry.games) }]
                    : ['S', 'A', 'B', 'C', 'D', 'F'].map(label => ({ label, games: gameIds(entry.tiers?.[label]) }))
                        .filter(group => group.games.length > 0),
            }];
    });
}
export function readSharedLists(value) {
    return (Array.isArray(value) ? value : []).flatMap(entry => typeof entry?.title === 'string' && Array.isArray(entry.groups) ? [{
            title: entry.title,
            groups: entry.groups.flatMap((group) => typeof group?.label === 'string' ? [{ label: group.label, games: gameIds(group.games) }] : []),
        }] : []);
}
export function sharedGames(value) {
    return gameIds(value);
}
export async function sectionAudience(fs, db, uid, name) {
    const snapshot = await fs.getDocFromServer(section(fs, db, uid, name));
    return audienceOf(snapshot.data()?.audience);
}
export async function readSharedSection(fs, db, uid, name) {
    try {
        const snapshot = await fs.getDocFromServer(section(fs, db, uid, name));
        return snapshot.exists() ? { status: 'available', content: snapshot.data().content } : null;
    }
    catch (error) {
        if (errorCode(error) === 'permission-denied')
            return { status: 'restricted' };
        throw error;
    }
}
export async function syncProfileSection(fs, db, uid, name, selected) {
    const ref = section(fs, db, uid, name);
    return fs.runTransaction(db, async (transaction) => {
        const existing = await transaction.get(ref);
        const audience = selected ?? audienceOf(existing.data()?.audience);
        if (audience === 'private') {
            const content = name === 'backlog' ? { games: [] } : { lists: [] };
            if (!existing.exists() || existing.data()?.audience !== 'private' || JSON.stringify(existing.data()?.content) !== JSON.stringify(content)) {
                transaction.set(ref, { audience: 'private', content });
            }
            return;
        }
        const content = name === 'statistics' ? {} : name === 'achievements' ? await (async () => {
            const source = await transaction.get(fs.doc(db, 'apps', 'playprint', 'users', uid, 'achievementState', 'summary'));
            const state = source.exists() ? source.data() : emptyAchievementState();
            return { progression: buildPublicAchievementSnapshot(state) };
        })() : await (async () => {
            const source = await transaction.get(fs.doc(db, 'apps', 'playprint', 'users', uid, 'preferences', profileSections[name].key));
            const value = JSON.parse(source.data()?.value ?? '[]');
            return name === 'backlog' ? { games: gameIds(value) } : { lists: sharedLists(name, value) };
        })();
        const previous = existing.data();
        if (previous?.audience === audience && JSON.stringify(previous.content) === JSON.stringify(content))
            return;
        transaction.set(ref, { audience, content });
    });
}
