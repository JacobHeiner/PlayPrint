import { emptyAchievementState } from '../domain/achievement-engine.js';
import { achievementsById } from '../domain/achievement-catalog.js';
import { avatarRingGeometry, buildAchievementCards, earnedNonlegacyFamilyCount, highestEarnedGalleryCards } from '../domain/achievement-presentation.js';
import { playerLevelProgress } from '../domain/achievement-progression.js';
import { getCachedAchievementState, isAchievementStateCacheFresh, readAchievementState, subscribeAchievementState } from '../services/achievement-store.js';
import { session } from '../services/runtime.js';
import { navigation } from '../state/navigation.js';
import { esc } from './dom.js';
import { achievementBadgeMarkup, openAchievementBadgeViewer } from './achievement-badge.js';
import { isAchievementExperienceEnabled } from '../domain/achievement-release.js';
const filters = [
    { id: 'all', label: 'All' },
    { id: 'inProgress', label: 'In Progress' },
    { id: 'completed', label: 'Completed' },
];
let ownFilter = 'all';
const publicFilters = new Map();
let ownGallery = false;
const publicGalleries = new Map();
const publicCollectionStates = new Map();
const filterTransitionCleanup = new WeakMap();
const filterTransitionAnimations = new WeakMap();
let ownCollectionState = null;
let pendingState = null;
let refreshOwnProfile = null;
let refreshPublicProfile = null;
let subscribed = false;
function validProgression(value) {
    if (!value || typeof value !== 'object')
        return null;
    const snapshot = value;
    if (snapshot.schemaVersion !== 1 || !Number.isFinite(snapshot.lifetimeXP) || !snapshot.earned)
        return null;
    return snapshot;
}
export function getAchievementProgression(value) {
    return validProgression(value);
}
export function levelIndicatorMarkup(lifetimeXP) {
    if (!isAchievementExperienceEnabled() || !Number.isFinite(lifetimeXP))
        return '';
    const level = playerLevelProgress(Math.max(0, lifetimeXP)).level;
    return `<span class="ppAchievementLevel" aria-label="Level ${level}">Level ${level}</span>`;
}
export function avatarProgressMarkup(avatar, lifetimeXP) {
    if (!isAchievementExperienceEnabled() || !Number.isFinite(lifetimeXP))
        return avatar;
    const geometry = avatarRingGeometry(playerLevelProgress(Math.max(0, lifetimeXP)).progressPercent);
    const fill = geometry.fillLength > 0
        ? `<circle class="ppAchievementRingFill" cx="42" cy="42" r="38" transform="rotate(${geometry.rotationDegrees} 42 42)" stroke-dasharray="${geometry.fillLength} ${geometry.remainingLength}"/>`
        : '';
    return `<span class="ppAchievementAvatar" aria-label="Level progress ${Math.round(geometry.percent)} percent">${avatar}<svg class="ppAchievementRing" viewBox="0 0 84 84" aria-hidden="true" focusable="false"><circle class="ppAchievementRingTrack" cx="42" cy="42" r="38" transform="rotate(${geometry.rotationDegrees} 42 42)" stroke-dasharray="${geometry.visibleArc} ${geometry.circumference - geometry.visibleArc}"/>${fill}</svg></span>`;
}
function progressBar(value, target, label) {
    const percent = target > 0 ? Math.min(100, Math.max(0, value / target * 100)) : 0;
    return `<div class="ppAchievementProgress" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${Math.min(value, target)}"><span style="width:${percent}%"></span></div>`;
}
function artwork(card, interactive = false, earnedTiers) {
    const definition = card.achievementId ? achievementsById.get(card.achievementId) : undefined;
    if (!definition)
        return '<span class="ppAchievementArtwork" data-badge-shape="roundedSquare" data-earned="false"><span aria-hidden="true">?</span></span>';
    const owned = card.kind === 'completed' || (card.kind === 'progress' && !!card.earnedTier);
    return achievementBadgeMarkup(definition, {
        earned: owned,
        tier: card.tier || card.earnedTier,
        interactive,
        label: card.tier ? `${card.name}, tier ${card.tier}` : card.name,
        requirement: card.requirement,
        rarity: card.rarity,
        earnedTiers,
    });
}
function levelCard(state) {
    const level = playerLevelProgress(state.lifetimeXP);
    const upcoming = level.level + 1;
    return `<section class="ppAchievementLevelCard" aria-label="Player progression"><div class="ppAchievementLevelIcon" aria-hidden="true"><svg viewBox="0 0 48 48"><path d="M24 4 29.8 16l13.2 1.9-9.5 9.2 2.2 13L24 34l-11.7 6.1 2.2-13L5 17.9 18.2 16 24 4Z"/><circle cx="24" cy="23" r="5"/></svg></div><div class="ppAchievementLevelInfo"><div class="ppAchievementLevelTitle"><div><span class="ppAchievementEyebrow">PLAYER LEVEL</span><h3>Level ${level.level}</h3></div><strong>${level.lifetimeXP.toLocaleString()} XP</strong></div>${progressBar(level.xpTowardNextLevel, level.xpRequiredForNextLevel, `Level ${upcoming} progress`)}<div class="ppAchievementLevelMeta"><span>${level.xpTowardNextLevel.toLocaleString()} / ${level.xpRequiredForNextLevel.toLocaleString()} XP</span><span>Level ${upcoming} · ${level.remainingXP.toLocaleString()} XP remaining</span></div></div></section>`;
}
function rarityText(value) {
    if (value === undefined)
        return '';
    const percent = value < 0.05 ? '&lt;0.1' : value.toFixed(1);
    return `<small class="ppAchievementRarity">${percent}% of players earned this</small>`;
}
function cardMarkup(card) {
    if (card.kind === 'hiddenPlaceholder') {
        return `<article class="ppAchievementCard ppAchievementMystery">${artwork(card)}<div><h3>Hidden Achievement</h3><p>Keep exploring PlayPrint to discover an achievement.</p></div></article>`;
    }
    if (card.kind === 'mysterious') {
        return `<article class="ppAchievementCard ppAchievementMystery">${artwork(card)}<div><h3>${esc(card.name)}</h3><p>${esc(card.requirement)}</p></div></article>`;
    }
    if (card.kind === 'progress') {
        const progress = card.progress || 0, target = card.target || 1;
        const tierLabel = card.earnedTier ? `<small class="ppAchievementTier ppAchievementTierCurrent">Tier ${card.earnedTier} earned · Tier ${(card.earnedTier || 0) + 1} next</small>` : '';
        return `<article class="ppAchievementCard ppAchievementInProgress">${artwork(card)}<div class="ppAchievementCardBody"><h3>${esc(card.name)}</h3>${tierLabel}<p>${esc(card.requirement)}</p><strong class="ppAchievementReward">+${(card.xp || 0).toLocaleString()} XP</strong>${progressBar(progress, target, `${card.name} progress`)}<div class="ppAchievementCardMeta"><span>${progress.toLocaleString()} / ${target.toLocaleString()}</span><span>${(card.remaining || 0).toLocaleString()} remaining</span></div></div></article>`;
    }
    const completedLabel = card.tier ? `Tier ${card.tier} earned` : 'Completed';
    return `<article class="ppAchievementCard ppAchievementCompleted">${artwork(card, true)}<div class="ppAchievementCardBody"><div class="ppAchievementCompletedHead"><h3>${esc(card.name)}</h3><span aria-label="${completedLabel}" class="ppAchievementCheck">✓</span></div><p>${esc(card.requirement)}</p>${card.tier ? `<small class="ppAchievementTier">${completedLabel}</small>` : ''}${rarityText(card.rarity)}</div></article>`;
}
function renderCards(cards) {
    const result = [];
    for (let index = 0; index < cards.length;) {
        const card = cards[index];
        const definition = card.achievementId ? achievementsById.get(card.achievementId) : undefined;
        if (card.kind !== 'completed' || !definition?.milestones) {
            result.push(cardMarkup(card));
            index += 1;
            continue;
        }
        const family = [];
        while (index < cards.length && cards[index].kind === 'completed' && cards[index].achievementId === card.achievementId)
            family.push(cards[index++]);
        const highest = family[family.length - 1];
        result.push(`<details class="ppAchievementTierFamily"><summary>${artwork(highest, true)}<span class="ppAchievementTierFamilyInfo"><strong>${esc(card.name)}</strong><small class="ppAchievementTier ppAchievementTierProminent">Tier ${highest.tier} of ${definition.milestones.length} earned</small><small>${family.length} earned tiers · View tiers</small></span><span class="ppAchievementCheck" aria-label="Completed">✓</span></summary><div class="ppAchievementTierEntries">${family.map(cardMarkup).join('')}</div></details>`);
    }
    return result.join('');
}
export function achievementCollectionMarkup(state, filter = 'all', options = {}) {
    if (!isAchievementExperienceEnabled())
        return '';
    if (options.publicId) {
        publicCollectionStates.clear();
        publicCollectionStates.set(options.publicId, state);
    }
    else
        ownCollectionState = state;
    const count = earnedNonlegacyFamilyCount(state);
    const publicOnly = !!options.publicId;
    filter = publicOnly ? 'completed' : filter;
    const filterButtons = publicOnly ? '' : filters.map(item => `<button type="button" data-achievement-filter="${item.id}" data-achievement-filter-owner="${options.publicId ? `public:${esc(options.publicId)}` : 'self'}" aria-pressed="${filter === item.id}">${item.label}</button>`).join('');
    const cards = buildAchievementCards(state, filter, options.rarity);
    const galleryButton = `<div class="ppAchievementGalleryToggle"><button type="button" data-achievement-gallery="${options.publicId ? `public:${esc(options.publicId)}` : 'self'}" aria-pressed="${!!options.gallery}">${options.gallery ? 'Back to Collection' : 'Medal Gallery'}</button></div>`;
    if (options.gallery) {
        const earned = buildAchievementCards(state, 'completed', options.rarity);
        const galleryCards = highestEarnedGalleryCards(earned);
        const tiles = galleryCards.map((card, index) => {
            const delay = Math.min(index * 24, 480);
            const reflection = Math.random() < 0.2;
            const familyTiers = card.achievementId && achievementsById.get(card.achievementId)?.milestones
                ? earned.filter(candidate => candidate.achievementId === card.achievementId && candidate.tier)
                    .map(candidate => ({ tier: candidate.tier, requirement: candidate.requirement, ...(candidate.rarity === undefined ? {} : { rarity: candidate.rarity }) }))
                : undefined;
            return `<div class="ppAchievementGalleryTile" style="--ppGalleryEnterDelay:${delay}ms"${reflection ? ' data-random-reflection="true"' : ''}>${artwork(card, true, familyTiers)}</div>`;
        }).join('');
        return `<section class="ppAchievementCollection" data-achievement-owner="${options.publicId ? `public:${esc(options.publicId)}` : 'self'}" data-current-filter="${filter}">${levelCard(state)}${galleryButton}<div class="ppAchievementSummary"><span>Achievement Collection</span><strong>${count} / 59 achievements</strong></div><div class="ppAchievementMedalGallery" aria-label="Earned Medal Gallery">${tiles || '<p class="ppAchievementEmpty">Earn achievements to fill your Medal Gallery.</p>'}</div></section>`;
    }
    const empty = filter === 'inProgress'
        ? 'No visible achievements are in progress right now.'
        : filter === 'completed' ? 'Achievements you earn will be collected here.' : 'Achievements will appear here as you play.';
    return `<section class="ppAchievementCollection" data-achievement-owner="${options.publicId ? `public:${esc(options.publicId)}` : 'self'}" data-current-filter="${filter}">${levelCard(state)}${galleryButton}<div class="ppAchievementSummary"><span>Achievement Collection</span><strong>${count} / 59 achievements</strong></div>${publicOnly ? '' : `<div class="ppAchievementFilters" role="group" aria-label="Achievement filter">${filterButtons}</div>`}<div class="ppAchievementListViewport"><div class="ppAchievementList">${renderCards(cards) || `<p class="ppAchievementEmpty">${publicOnly ? 'No earned achievements to display.' : empty}</p>`}</div></div></section>`;
}
export function achievementPageMarkup(state) {
    if (!isAchievementExperienceEnabled())
        return '';
    return achievementCollectionMarkup(state || getCachedAchievementState() || emptyAchievementState(), ownFilter, { gallery: ownGallery });
}
export function sharedAchievementState(snapshot) {
    if (!snapshot)
        return null;
    return {
        schemaVersion: 1,
        revision: 0,
        lifetimeXP: Math.max(0, Math.floor(snapshot.lifetimeXP)),
        progress: {},
        earned: snapshot.earned,
        collectionBonuses: {},
        migration: { version: 1, status: 'complete' },
    };
}
export function publicAchievementCollectionMarkup(uid, snapshot) {
    if (!isAchievementExperienceEnabled())
        return '';
    if (!snapshot)
        return '<p class="muted">Achievements are not available yet.</p>';
    const filter = publicFilters.get(uid) || 'all';
    const state = sharedAchievementState(snapshot);
    // Profile owners can edit their shared section, so only a future trusted rarity source may supply this value.
    return state ? achievementCollectionMarkup(state, filter, { publicId: uid, gallery: publicGalleries.get(uid) || false }) : '<p class="muted">Achievements are not available yet.</p>';
}
export function ensureOwnAchievementState() {
    if (!session.uid || isAchievementStateCacheFresh() || pendingState)
        return;
    pendingState = readAchievementState(0).finally(() => { pendingState = null; });
    void pendingState.then(() => refreshOwnProfile?.()).catch(() => { });
}
export function attachAchievementActions(refresh, target = 'own') {
    if (target === 'own')
        refreshOwnProfile = refresh;
    else
        refreshPublicProfile = refresh;
    if (subscribed)
        return;
    subscribed = true;
    subscribeAchievementState(() => {
        const visible = navigation.page === 'profile' ||
            (navigation.page === 'section' && navigation.section === 'Achievements');
        if (visible)
            (navigation.page === 'publicprofile' ? refreshPublicProfile : refreshOwnProfile)?.();
    });
    document.addEventListener('click', event => {
        const badgeButton = event.target.closest('.ppAchievementBadgeButton');
        if (badgeButton) {
            const definition = achievementsById.get(badgeButton.dataset.achievementId || '');
            if (!definition)
                return;
            const tier = Number(badgeButton.dataset.achievementTier) || undefined;
            const requirement = badgeButton.dataset.achievementRequirement || definition.requirement;
            const rarity = Number(badgeButton.dataset.achievementRarity);
            let earnedTiers;
            try {
                const parsed = JSON.parse(badgeButton.dataset.achievementEarnedTiers || 'null');
                if (Array.isArray(parsed))
                    earnedTiers = parsed.filter(item => Number.isInteger(item?.tier) && item.tier > 0 && item.tier <= (definition.milestones?.length || 0) && typeof item.requirement === 'string');
            }
            catch {
                earnedTiers = undefined;
            }
            openAchievementBadgeViewer(definition, tier, requirement, Number.isFinite(rarity) && rarity > 0 ? rarity : undefined, undefined, earnedTiers);
            return;
        }
        const button = event.target.closest('[data-achievement-filter]');
        if (button) {
            const value = button.dataset.achievementFilter;
            const owner = button.dataset.achievementFilterOwner || 'self';
            if (!filters.some(filter => filter.id === value))
                return;
            const panel = button.closest('.ppAchievementCollection');
            const previous = (panel?.dataset.currentFilter || 'all');
            if (previous === value)
                return;
            const state = owner === 'self' ? ownCollectionState || getCachedAchievementState() : publicCollectionStates.get(owner.slice('public:'.length));
            if (owner === 'self')
                ownFilter = value;
            else
                publicFilters.set(owner.slice('public:'.length), value);
            if (panel)
                panel.dataset.currentFilter = value;
            panel?.querySelectorAll('[data-achievement-filter]').forEach(filterButton => filterButton.setAttribute('aria-pressed', String(filterButton.dataset.achievementFilter === value)));
            const viewport = panel?.querySelector('.ppAchievementListViewport');
            const list = viewport?.querySelector('.ppAchievementList');
            if (!state || !viewport || !list) {
                (owner === 'self' ? refreshOwnProfile : refreshPublicProfile)?.();
                return;
            }
            const previousTimer = filterTransitionCleanup.get(viewport);
            if (previousTimer)
                window.clearTimeout(previousTimer);
            filterTransitionAnimations.get(viewport)?.forEach(animation => animation.cancel());
            viewport.querySelector('.ppAchievementListOutgoing')?.remove();
            viewport.style.minHeight = '';
            const indexOf = (filterId) => filters.findIndex(item => item.id === filterId);
            const direction = indexOf(value) > indexOf(previous) ? 1 : -1;
            const outgoing = list.cloneNode(true);
            outgoing.classList.add('ppAchievementListOutgoing');
            outgoing.setAttribute('aria-hidden', 'true');
            outgoing.inert = true;
            viewport.append(outgoing);
            const cardsForFilter = buildAchievementCards(state, value);
            const empty = value === 'inProgress' ? 'No visible achievements are in progress right now.'
                : value === 'completed' ? 'Achievements you earn will be collected here.' : 'Achievements will appear here as you play.';
            list.innerHTML = renderCards(cardsForFilter) || `<p class="ppAchievementEmpty">${empty}</p>`;
            viewport.style.minHeight = `${Math.max(list.offsetHeight, outgoing.offsetHeight)}px`;
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                outgoing.remove();
                viewport.style.minHeight = '';
                return;
            }
            const animations = [
                outgoing.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-direction * 18}px)`, opacity: 0 }], { duration: 190, easing: 'ease-out' }),
                list.animate([{ transform: `translateX(${direction * 18}px)`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 220, easing: 'ease-out' }),
            ];
            filterTransitionAnimations.set(viewport, animations);
            animations[0].onfinish = () => outgoing.remove();
            const timer = window.setTimeout(() => { viewport.querySelector('.ppAchievementListOutgoing')?.remove(); viewport.style.minHeight = ''; }, 240);
            filterTransitionCleanup.set(viewport, timer);
            return;
        }
        const galleryButton = event.target.closest('[data-achievement-gallery]');
        if (!galleryButton)
            return;
        const owner = galleryButton.dataset.achievementGallery || 'self';
        if (owner === 'self')
            ownGallery = !ownGallery;
        else {
            const uid = owner.slice('public:'.length);
            publicGalleries.set(uid, !(publicGalleries.get(uid) || false));
        }
        (owner === 'self' ? refreshOwnProfile : refreshPublicProfile)?.();
    });
}
