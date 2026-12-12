import { reviewGuideStep } from '../domain/tutorial-eligibility.js';
import { session } from '../services/runtime.js';
import { readPref } from '../services/preferences.js';
import { navigation } from '../state/navigation.js';
import { reviewSession } from '../state/review-session.js';
import { root } from './dom.js';
import { settingsState } from './settings.js';
import { hasSeenContext, showHelpTutorials } from './tutorials.js';
const relevantSections = {
    Achievements: { topic: 'achievements', label: 'Achievement tips' },
    Rankings: { topic: 'collections', label: 'Rankings help', step: 1 },
    Backlog: { topic: 'collections', label: 'Backlog help' },
    'Game Shelf': { topic: 'collections', label: 'Collections help', step: 1 },
    Statistics: { topic: 'stats', label: 'About your statistics' },
    Playprint: { topic: 'fingerprint', label: 'What is my PlayPrint?' },
};
function locate() {
    if (navigation.page === 'home')
        return [root.querySelector('.pp655body'),
            [{ topic: 'home', label: 'Home tips' }, { topic: 'deck', label: 'Review stacks' }, { topic: 'notifications', label: 'Notifications help' }]];
    if (navigation.page === 'explore')
        return [root.querySelector('[data-explore-discovery-content]'), [{ topic: 'explore', label: 'Explore and Search help' }]];
    if (navigation.page === 'profile')
        return [root.querySelector('.profileview:not(.pp689public)'), [{ topic: 'emblems', label: 'Photo and emblem help' }]];
    if (navigation.page === 'review') {
        const step = reviewGuideStep(reviewSession.stage, reviewSession.settings);
        return [root.querySelector('.expView, .panel:not(.shellnav)'), step === null ? [] : [{ topic: 'review', label: 'Scoring help', step }]];
    }
    if (navigation.page === 'section') {
        const tab = readPref('playprint.activityTab', 'My Games');
        if (navigation.section === 'Play Activity')
            return [root.querySelector('.profileScreen'), [tab === 'Journal'
                        ? { topic: 'journal', label: 'Journal help' } : { topic: 'status', label: 'Status and platform help' }]];
        const hint = relevantSections[navigation.section];
        if (hint)
            return [root.querySelector('.profileScreen'), [hint]];
    }
    if (navigation.page === 'library' || navigation.page === 'reviewdetail')
        return [root.querySelector('.profileScreen, .profileview'), [{ topic: 'review', label: 'How rankings use your scores', step: 5 }]];
    return [null, []];
}
export function refreshContextualHelp() {
    const prior = root.querySelector('[data-contextual-help]');
    if (session.guest || settingsState.onboarding || !readPref('playprint.helpTipsEnabled.v1', true)) {
        prior?.remove();
        return;
    }
    const [host, hints] = locate();
    const showAll = readPref('playprint.alwaysTips', false);
    const candidates = hints.filter(h => showAll || !hasSeenContext(h.topic, h.step ?? 0));
    if (!host || !candidates.length) {
        prior?.remove();
        return;
    }
    const key = candidates.map(x => x.topic + ':' + (x.step ?? 0)).join(',');
    if (prior && prior.parentElement === host && prior.dataset.contextualHelp === key)
        return;
    prior?.remove();
    const rail = document.createElement('div');
    rail.className = 'ppContextualHelp';
    rail.dataset.contextualHelp = key;
    rail.setAttribute('aria-label', 'Helpful tips');
    for (const hint of candidates) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pp-button pp-button--secondary';
        button.textContent = hint.label;
        button.onclick = () => showHelpTutorials(button, { topicId: hint.topic, step: hint.step, contextual: true, onClose: refreshContextualHelp });
        rail.append(button);
    }
    const heading = host.querySelector(':scope > .sectionhead, :scope > h2, :scope > .pp64profileHeader');
    if (heading)
        heading.after(rail);
    else
        host.prepend(rail);
}
