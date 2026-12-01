import { activityVisibilityAvailable, migrateActivityAudience, readActivityAudience } from '../services/activity-visibility.js';
import { refreshPublishedActivity } from '../services/community-feed.js';
import { scope } from '../services/auth.js';
import { audiences, profileSections, sectionAudience, syncProfileSection } from '../services/profile-sections.js';
import { db, fs, pp651Schedule } from '../services/profiles.js';
import { v61dialog } from './dom.js';
import { pp633Icon } from './icons.js';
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
        achievements: profileSections.achievements.label,
        ...activityLabels,
    };
    const sections = Object.keys(labels);
    const dialog = v61dialog('<h3>Privacy</h3>' +
        '<p>Your PlayPrint account saves your reviews, lists, and preferences so they’re available across your devices.</p>' +
        '<p>We don’t sell your personal information or use your PlayPrint activity to target ads. If we add ads, they’ll help cover the cost of developing and running PlayPrint.</p>' +
        sections.map(name => '<section data-profile-visibility="' + name + '"><h4>' + labels[name] + ' visibility</h4>' +
            '<div class="pp64tabs pp642feedtabs privacy-tabs" role="group" aria-label="' + labels[name] + ' visibility">' +
            audiences.map((value, i) => '<button type="button" data-audience="' + value + '" aria-pressed="false" disabled>' +
                pp633Icon(['lock', 'users', 'globe'][i]) + value[0].toUpperCase() + value.slice(1) + '</button>').join('') +
            '</div><p class="muted" role="status">Checking availability…</p></section>').join('') +
        '<form method="dialog"><button type="submit">Close</button></form>');
    dialog.setAttribute('aria-label', 'Privacy');
    await Promise.all(sections.map(name => configureVisibility(dialog, uid, name)));
}
async function configureVisibility(dialog, uid, name) {
    const row = dialog.querySelector('[data-profile-visibility="' + name + '"]');
    const tabs = row.querySelector('.privacy-tabs');
    const buttons = [...tabs.querySelectorAll('button')];
    const status = row.querySelector('[role="status"]');
    const message = {
        private: 'Only you can see this section.',
        friends: 'People you follow who also follow you can see this section.',
        public: 'Anyone can see this section.',
    };
    const display = (audience, help = message[audience]) => {
        tabs.style.setProperty('--feed-index', String(audiences.indexOf(audience)));
        tabs.classList.add('privacy-ready');
        for (const button of buttons) {
            const chosen = button.dataset.audience === audience;
            button.disabled = false;
            button.classList.toggle('chosen', chosen);
            button.setAttribute('aria-pressed', String(chosen));
        }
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
            display(state.audience, help ?? (state.moving ? 'Sharing is still updating. Tap the selected option to resume.' : undefined));
            if (state.moving)
                for (const button of buttons)
                    button.disabled = button.dataset.audience !== state.audience;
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
                status.textContent = 'Saving…';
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
                        status.textContent = 'Could not confirm the change. Reopen Privacy when connected.';
                        return;
                    }
                    showState(state.moving ? undefined : 'Could not save. Check your connection and try again.');
                }
            };
    }
    catch {
        if (dialog.open)
            status.textContent = 'Sharing is unavailable right now.';
    }
}
