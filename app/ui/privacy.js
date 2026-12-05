import { activityVisibilityAvailable, migrateActivityAudience, readActivityAudience } from '../services/activity-visibility.js';
import { refreshPublishedActivity } from '../services/community-feed.js';
import { scope } from '../services/auth.js';
import { audiences, profileSections, sectionAudience, syncProfileSection } from '../services/profile-sections.js';
import { db, fs, pp651Schedule } from '../services/profiles.js';
import { v61dialog } from './dom.js';
import { pp633Icon } from './icons.js';
import { isAchievementExperienceEnabled } from '../domain/achievement-release.js';
const visibilityLabels = { private: 'Private', friends: 'Friends', public: 'Public' };
const visibilityDescriptions = { private: 'Only you', friends: 'Friends only', public: 'Everyone' };
const visibilityIcons = { private: 'lock', friends: 'users', public: 'globe' };
const activityLabels = { reviews: 'Reviews', activity: 'Play Activity' };
export async function openPrivacy() {
    const uid = scope;
    if (!uid)
        return;
    const labels = {
        backlog: profileSections.backlog.label,
        tierLists: profileSections.tierLists.label,
        gameShelf: profileSections.gameShelf.label,
        statistics: profileSections.statistics.label,
        ...(isAchievementExperienceEnabled() ? { achievements: profileSections.achievements.label } : {}),
        ...activityLabels,
    };
    const sections = Object.keys(labels);
    const dialog = v61dialog('<h3>Privacy</h3>' +
        '<p>Your PlayPrint account saves your reviews, lists, and preferences so they’re available across your devices.</p>' +
        '<p>We don’t sell your personal information or use your PlayPrint activity to target ads. If we add ads, they’ll help cover the cost of developing and running PlayPrint.</p>' +
        '<div class="privacy-columns" aria-hidden="true">' +
        audiences.map(value => '<span>' + visibilityLabels[value] + '</span>').join('') + '</div>' +
        sections.map(name => '<section class="privacy-row" data-profile-visibility="' + name + '">' +
            '<div><h4>' + labels[name] + '</h4><p class="muted privacy-description">Checking…</p></div>' +
            '<div class="privacy-segments" role="group" aria-label="' + labels[name] + ' visibility">' +
            audiences.map(value => '<button type="button" data-audience="' + value + '" aria-label="' +
                visibilityLabels[value] + '" aria-pressed="false" disabled>' +
                pp633Icon(visibilityIcons[value]) + '</button>').join('') +
            '</div><p class="muted privacy-status" role="status"></p></section>').join('') +
        '<form method="dialog"><button type="submit">Close</button></form>');
    dialog.classList.add('privacy-dialog');
    dialog.setAttribute('aria-label', 'Privacy');
    await Promise.all(sections.map(name => configureVisibility(dialog, uid, name)));
}
async function configureVisibility(dialog, uid, name) {
    const row = dialog.querySelector('[data-profile-visibility="' + name + '"]');
    const segments = row.querySelector('.privacy-segments');
    const buttons = [...segments.querySelectorAll('button')];
    const description = row.querySelector('.privacy-description');
    const status = row.querySelector('[role="status"]');
    const display = (audience, help = '') => {
        segments.style.setProperty('--privacy-index', String(audiences.indexOf(audience)));
        segments.classList.add('privacy-ready');
        for (const button of buttons) {
            button.setAttribute('aria-pressed', String(button.dataset.audience === audience));
        }
        description.textContent = visibilityDescriptions[audience];
        status.textContent = help;
    };
    try {
        if (!db)
            throw Error('Firestore unavailable');
        const posts = name === 'reviews' || name === 'activity';
        if (posts && !await activityVisibilityAvailable(fs, db))
            throw Error('Firestore rules unavailable');
        let state = posts ? await readActivityAudience(fs, db, uid, name) :
            { audience: await sectionAudience(fs, db, uid, name), moving: false };
        if (!dialog.open || scope !== uid)
            return;
        const showState = (help) => {
            display(state.audience, help ?? (state.moving ? 'Sharing is still updating. Some posts may still have their previous visibility. Tap the selected option to resume.' : undefined));
            for (const button of buttons)
                button.disabled = state.moving && button.dataset.audience !== state.audience;
        };
        showState();
        for (const button of buttons)
            button.onclick = async () => {
                const next = button.dataset.audience;
                if ((next === state.audience && !state.moving) || scope !== uid)
                    return;
                if (name === 'reviews' && next !== 'public' && !state.moving && state.audience === 'public' &&
                    !confirm('Remove your reviews from public profiles, feeds, rankings, and community scores? Your reviews will stay in your review history.'))
                    return;
                for (const control of buttons)
                    control.disabled = true;
                display(next, 'Saving…');
                try {
                    if (posts) {
                        await migrateActivityAudience(fs, db, uid, name, next);
                        refreshPublishedActivity();
                    }
                    else
                        await syncProfileSection(fs, db, uid, name, next);
                    pp651Schedule(true);
                    state = { audience: next, moving: false };
                    if (dialog.open)
                        showState();
                }
                catch {
                    if (posts) {
                        try {
                            state = await readActivityAudience(fs, db, uid, name);
                        }
                        catch { /* Keep last confirmed state. */ }
                    }
                    if (!dialog.open)
                        return;
                    if (posts && !navigator.onLine) {
                        display(state.audience, 'Could not confirm the change. Reopen Privacy when connected.');
                        return;
                    }
                    showState(state.moving ? undefined : 'Could not save. Check your connection and try again.');
                }
            };
    }
    catch {
        if (dialog.open)
            description.textContent = 'Sharing unavailable';
    }
}
