import { achievementsById, achievementCatalog } from '../domain/achievement-catalog.js';
import { achievementCelebrationArrivalDelay, achievementCelebrationCollectionDelay, achievementCelebrationGridLayout, achievementCelebrationGridSpec, achievementIndividualEntranceDurationMs, achievementIndividualEntranceTurnFrames, achievementIndividualHapticBuildup, achievementIndividualHapticCrackles, achievementIndividualHapticImpact, settleIndividualEntranceTransform, } from '../domain/achievement-celebration.js';
import { claimAchievementCelebration, acknowledgeAchievementCelebration, subscribeAchievementCelebrations, } from '../services/achievement-store.js';
import { achievementBadgeMarkup, achievementBadgeViewerMarkup, attachAchievementBadgeInteraction, openAchievementBadgeViewer } from './achievement-badge.js';
import { isAchievementDevelopmentPreview, achievementReleaseConfiguration } from '../domain/achievement-release.js';
import { esc, v61dialog } from './dom.js';
import { navigation } from '../state/navigation.js';
import { pp635log } from './release-notes.js';
let unsubscribe = null;
let activeDialog = null;
let activeRecord = null;
let claimant = '';
let renewTimer = 0;
let retryTimers = new Map();
let queued = new Map();
let claimBusy = new Set();
const dismissingCelebrations = new WeakSet();
function sessionClaimant() {
    if (claimant)
        return claimant;
    try {
        claimant = sessionStorage.getItem('playprint.achievementCelebrationSession') || crypto.randomUUID();
        sessionStorage.setItem('playprint.achievementCelebrationSession', claimant);
    }
    catch {
        claimant = crypto.randomUUID();
    }
    return claimant;
}
function eligible(record) {
    const retroactiveLaunchEnabled = pp635log[0]?.[0] === '7.0.0';
    return !record.acknowledgedAt && Array.isArray(record.unlocks) && record.unlocks.length > 0 &&
        (record.retroactive !== true || retroactiveLaunchEnabled);
}
function requirementFor(definition, tier) {
    const milestone = tier ? definition.milestones?.[tier - 1] : undefined;
    if (!milestone)
        return definition.requirement;
    const match = definition.requirement.match(/^(.+?)\.$/);
    return `${match?.[1] || definition.requirement} (${milestone.count.toLocaleString()})`;
}
function rewardXP(record) {
    return record.rewards.reduce((sum, reward) => sum + (reward.source === 'achievement' || reward.source === 'collection' ? Math.max(0, reward.xp || 0) : 0), 0);
}
function confetti(dialog) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches)
        return () => { };
    const host = dialog.querySelector('.ppCelebrationConfetti');
    if (!host)
        return () => { };
    const colors = ['#ffd166', '#66d9c8', '#7aa9ff', '#f28fbd', '#ffffff'];
    const timers = [];
    for (let i = 0; i < 24; i += 1) {
        const piece = document.createElement('i');
        piece.style.setProperty('--confetti-x', `${(Math.random() - .5) * 300}px`);
        piece.style.setProperty('--confetti-y', `${90 + Math.random() * 150}px`);
        piece.style.setProperty('--confetti-delay', `${Math.random() * 150}ms`);
        piece.style.setProperty('--confetti-color', colors[i % colors.length]);
        host.append(piece);
        timers.push(window.setTimeout(() => piece.remove(), 1400));
    }
    return () => { timers.forEach(window.clearTimeout); host.replaceChildren(); };
}
function individualCelebrationHaptics(turn) {
    const timers = new Set();
    const supported = typeof navigator.vibrate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let started = false;
    let snapped = false;
    let canceled = false;
    const vibrate = (pattern) => {
        if (!supported || !started || canceled || !document.contains(turn))
            return;
        try {
            navigator.vibrate(pattern);
        }
        catch { /* optional device haptics */ }
    };
    const after = (delay, effect) => {
        const timer = window.setTimeout(() => { timers.delete(timer); effect(); }, delay);
        timers.add(timer);
    };
    const cancel = () => {
        timers.forEach(window.clearTimeout);
        timers.clear();
        if (started && supported) {
            try {
                navigator.vibrate(0);
            }
            catch { /* optional device haptics */ }
        }
        started = false;
    };
    const onVisibilityChange = () => {
        if (!document.hidden)
            return;
        canceled = true;
        cancel();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return {
        start(durationMs) {
            if (!supported || started || canceled)
                return;
            started = true;
            for (const step of achievementIndividualHapticBuildup(durationMs)) {
                after(step.at, () => vibrate(step.pulse));
            }
        },
        impact() {
            if (!started || snapped)
                return;
            snapped = true;
            vibrate(achievementIndividualHapticImpact);
        },
        crackles() {
            if (snapped)
                vibrate([...achievementIndividualHapticCrackles]);
        },
        cancel,
        cleanup() {
            document.removeEventListener('visibilitychange', onVisibilityChange);
            cancel();
        },
    };
}
function createCelebrationMarkup(definition, tier, xp, preview = false) {
    const label = tier ? `Tier ${tier}` : 'Achievement';
    return `<section class="ppAchievementCelebration" aria-labelledby="ppCelebrationTitle">
    <div class="ppCelebrationConfetti" aria-hidden="true"></div>
    <p class="ppCelebrationEyebrow">${preview ? 'Development Preview' : 'Achievement Unlocked'}</p>
    <div class="ppCelebrationMedalWrap"><div class="ppCelebrationEntranceScale"><div class="ppBadgeEntranceTurn">${achievementBadgeViewerMarkup(definition, tier)}</div></div></div>
    <div class="ppCelebrationDetails">
      <h2 id="ppCelebrationTitle">${esc(definition.name)}</h2>
      ${tier ? `<strong class="ppCelebrationTier">${label}</strong>` : ''}
      <p class="ppCelebrationRequirement">${esc(requirementFor(definition, tier))}</p>
      ${xp > 0 ? `<p class="ppCelebrationXP">+${xp.toLocaleString()} XP</p>` : ''}
      <p class="ppBadgeInstruction">Drag the medal to inspect both sides</p>
      <div class="ppBadgeControls"><button type="button" data-badge-front>Front</button><button type="button" data-badge-back>Back</button></div>
      <button type="button" class="primary ppCelebrationContinue" data-celebration-continue>Continue</button>
      <p class="ppCelebrationError" role="status" aria-live="polite"></p>
    </div>
  </section>`;
}
function createGroupedCelebrationMarkup(record, preview = false) {
    const count = record.unlocks.length;
    const xp = rewardXP(record);
    const medals = record.unlocks.map((unlock, index) => {
        const definition = achievementsById.get(unlock.achievementId);
        if (!definition)
            return '';
        const label = unlock.tier ? `${definition.name}, Tier ${unlock.tier}` : definition.name;
        return `<button type="button" class="ppGroupMedalButton" data-group-inspect="${index}" aria-label="Inspect ${esc(label)}">${achievementBadgeMarkup(definition, { tier: unlock.tier, earned: true })}</button>`;
    }).join('');
    const retroactive = record.retroactive === true;
    return `<section class="ppAchievementCelebration ppAchievementGroupedCelebration" aria-labelledby="ppCelebrationTitle">
    <div class="ppCelebrationConfetti" aria-hidden="true"></div>
    <div class="ppCelebrationGroupView">
      <p class="ppCelebrationEyebrow">${preview ? 'Development Preview' : retroactive ? 'Welcome Back' : 'Achievement Collection'}</p>
      <h2 id="ppCelebrationTitle">Achievements Unlocked</h2>
      <p class="ppGroupCount">${count} ${count === 1 ? 'achievement' : 'achievements'} earned</p>
      <div class="ppAchievementCelebrationGrid" data-count="${count}" data-layout="${achievementCelebrationGridLayout(count)}" data-scroll="${count > 30}" style="--grid-columns:1;--medal-size:1px" aria-label="${count} earned achievements">${medals}</div>
      <div class="ppCelebrationGroupReward">
        ${xp > 0 ? `<p class="ppCelebrationXP">+${xp.toLocaleString()} XP</p>` : ''}
        <button type="button" class="primary ppCelebrationContinue" data-celebration-continue disabled>Continue</button>
        <p class="ppCelebrationError" role="status" aria-live="polite"></p>
      </div>
    </div>
  </section>`;
}
function layoutGroupedMedals(dialog) {
    const grid = dialog.querySelector('.ppAchievementCelebrationGrid');
    if (!grid)
        return () => { };
    const buttons = [...grid.querySelectorAll('.ppGroupMedalButton')];
    let previousColumns = 0;
    const layout = () => {
        if (!dialog.open)
            return;
        const bounds = grid.getBoundingClientRect();
        const style = getComputedStyle(grid);
        const gap = Number.parseFloat(style.rowGap) || 0;
        const spec = achievementCelebrationGridSpec(buttons.length, bounds.width, bounds.height, gap);
        grid.dataset.scroll = String(spec.scroll);
        grid.style.setProperty('--grid-columns', String(spec.columns));
        grid.style.setProperty('--grid-gap', `${spec.gap}px`);
        grid.style.setProperty('--medal-size', `${spec.medalSize}px`);
        if (previousColumns !== spec.columns) {
            const fragment = document.createDocumentFragment();
            for (let offset = 0; offset < buttons.length; offset += spec.columns) {
                const row = document.createElement('div');
                row.className = 'ppGroupMedalRow';
                row.setAttribute('role', 'presentation');
                buttons.slice(offset, offset + spec.columns).forEach(button => row.append(button));
                fragment.append(row);
            }
            grid.replaceChildren(fragment);
            previousColumns = spec.columns;
        }
    };
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(layout) : null;
    observer?.observe(grid);
    window.addEventListener('resize', layout);
    window.visualViewport?.addEventListener('resize', layout);
    layout();
    return () => {
        observer?.disconnect();
        window.removeEventListener('resize', layout);
        window.visualViewport?.removeEventListener('resize', layout);
    };
}
function inspectGroupedMedal(dialog, record, index, trigger) {
    const unlock = record.unlocks[index];
    const definition = achievementsById.get(unlock.achievementId);
    if (!definition || !dialog.open)
        return;
    openAchievementBadgeViewer(definition, unlock.tier, requirementFor(definition, unlock.tier), undefined, () => {
        if (dialog.open && trigger.isConnected)
            trigger.focus({ preventScroll: true });
    });
}
function destinationButton() {
    if (navigation.page === 'section' && navigation.section === 'Achievements') {
        const achievements = document.querySelector('[data-section="Achievements"]');
        if (achievements && achievements.getClientRects().length)
            return achievements;
    }
    const profile = document.querySelector('[data-shell="profile"]');
    return profile && profile.getClientRects().length ? profile : null;
}
function captureFlightMedals(dialog, grouped) {
    const layer = document.createElement('div');
    layer.className = 'ppAchievementFlightLayer';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    const medals = [];
    const sources = grouped
        ? [...dialog.querySelectorAll('.ppGroupMedalButton')].map(button => button.querySelector('.ppAchievementBadge')).filter((node) => !!node)
        : [dialog.querySelector('.ppBadgeStage')].filter((node) => !!node);
    for (const source of sources) {
        const rect = source.getBoundingClientRect();
        if (!rect.width || !rect.height)
            continue;
        const clone = source.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.inert = true;
        clone.removeAttribute('tabindex');
        clone.removeAttribute('aria-label');
        clone.classList.remove('ppBadgeDragging', 'ppBadgeSettling', 'ppGroupMedalButton', 'ppGroupMedalArrived');
        clone.removeAttribute('data-group-inspect');
        if (!grouped) {
            const turn = clone.querySelector('.ppBadgeEntranceTurn');
            const liveTurn = source.closest('.ppBadgeStage')?.querySelector('.ppBadgeEntranceTurn');
            if (turn && liveTurn)
                turn.style.transform = getComputedStyle(liveTurn).transform;
            clone.style.height = `${rect.height}px`;
            clone.style.width = `${rect.width}px`;
            clone.style.minHeight = '0';
            clone.style.margin = '0';
            clone.style.cursor = 'default';
        }
        else {
            clone.style.width = `${rect.width}px`;
            clone.style.height = `${rect.height}px`;
        }
        clone.style.position = 'absolute';
        clone.style.left = `${rect.left}px`;
        clone.style.top = `${rect.top}px`;
        clone.style.margin = '0';
        clone.style.transformOrigin = 'center center';
        clone.style.pointerEvents = 'none';
        layer.append(clone);
        medals.push({ element: clone, left: rect.left, top: rect.top, width: rect.width, height: rect.height });
    }
    document.body.append(layer);
    return { layer, medals };
}
function bounceDestination(target) {
    if (!target?.isConnected || !target.getClientRects().length)
        return;
    target.classList.remove('ppCelebrationDestinationBounce');
    void target.offsetWidth;
    target.classList.add('ppCelebrationDestinationBounce');
    window.setTimeout(() => target.classList.remove('ppCelebrationDestinationBounce'), 600);
}
async function playCollectionFlights(layer, medals, target, grouped, reducedMotion) {
    const targetRect = target?.isConnected ? target.getBoundingClientRect() : null;
    const dx = targetRect ? targetRect.left + targetRect.width / 2 : 0;
    const dy = targetRect ? targetRect.top + targetRect.height / 2 : 0;
    const animations = [];
    let cancelledByViewportChange = false;
    const cancelForViewport = () => {
        cancelledByViewportChange = true;
        animations.forEach(animation => animation.cancel());
    };
    window.addEventListener('resize', cancelForViewport, { once: true });
    window.addEventListener('scroll', cancelForViewport, { once: true, capture: true });
    window.visualViewport?.addEventListener('resize', cancelForViewport, { once: true });
    try {
        if (typeof medals[0]?.element.animate === 'function') {
            const flights = medals.map((medal, index) => {
                const distanceX = targetRect ? dx - (medal.left + medal.width / 2) : 0;
                const distanceY = targetRect ? dy - (medal.top + medal.height / 2) : 0;
                const delay = reducedMotion ? 0 : grouped ? 140 + achievementCelebrationCollectionDelay(index, medals.length) : 150;
                const duration = reducedMotion ? 130 : grouped ? Math.max(430, 760 - Math.max(0, medals.length - 6) * 11) : 690;
                const animation = medal.element.animate([
                    { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
                    ...(reducedMotion ? [] : [{ transform: `translate3d(${distanceX * .48}px,${distanceY * .48}px,0) scale(.58)`, opacity: .82 }]),
                    { transform: `translate3d(${distanceX}px,${distanceY}px,0) scale(${targetRect && !reducedMotion ? .09 : .82})`, opacity: 0 },
                ], { duration, delay, easing: 'cubic-bezier(.2,.68,.22,1)', fill: 'forwards' });
                animations.push(animation);
                return animation.finished.catch(() => undefined);
            });
            await Promise.all(flights);
        }
        else {
            await new Promise(resolve => window.setTimeout(resolve, reducedMotion ? 140 : grouped ? 1500 : 850));
        }
    }
    finally {
        window.removeEventListener('resize', cancelForViewport);
        window.removeEventListener('scroll', cancelForViewport, true);
        window.visualViewport?.removeEventListener('resize', cancelForViewport);
        animations.forEach(animation => animation.cancel());
        layer.remove();
    }
    if (!cancelledByViewportChange)
        bounceDestination(target);
}
async function continueCelebration(dialog, record, preview) {
    if (dismissingCelebrations.has(dialog) || !dialog.open)
        return;
    dismissingCelebrations.add(dialog);
    const button = dialog.querySelector('[data-celebration-continue]');
    const error = dialog.querySelector('.ppCelebrationError');
    if (button)
        button.disabled = true;
    let acknowledged = preview;
    try {
        if (!preview)
            acknowledged = await acknowledgeAchievementCelebration(record.id);
    }
    catch {
        acknowledged = false;
    }
    if (!acknowledged) {
        dismissingCelebrations.delete(dialog);
        if (button)
            button.disabled = false;
        if (error)
            error.textContent = 'Could not save this celebration yet. Please try Continue again when connected.';
        return;
    }
    queued.delete(record.id);
    window.clearTimeout(retryTimers.get(record.id));
    retryTimers.delete(record.id);
    window.clearInterval(renewTimer);
    const grouped = record.unlocks.length > 1 || record.retroactive === true;
    const target = destinationButton();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const captured = captureFlightMedals(dialog, grouped);
    if (dialog.open)
        dialog.close();
    void playCollectionFlights(captured.layer, captured.medals, target, grouped, reduced)
        .finally(() => window.setTimeout(tryPlayNext, 0));
}
async function showRecord(record, preview = false) {
    const unlock = record.unlocks[0];
    const definition = achievementsById.get(unlock.achievementId);
    if (!definition)
        return;
    const grouped = record.unlocks.length > 1 || record.retroactive === true;
    const dialog = v61dialog(grouped
        ? createGroupedCelebrationMarkup(record, preview)
        : createCelebrationMarkup(definition, unlock.tier, preview ? unlock.xp : rewardXP(record), preview));
    dialog.classList.add('ppAchievementCelebrationDialog');
    dialog.setAttribute('aria-label', grouped ? `${record.unlocks.length} achievements unlocked` : `Achievement unlocked: ${definition.name}`);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced)
        dialog.classList.add('ppCelebrationReducedMotion');
    if (grouped)
        dialog.classList.add('ppAchievementGroupedDialog');
    else if (!reduced)
        dialog.classList.add('ppCelebrationEntranceActive');
    const individualContinue = !grouped ? dialog.querySelector('[data-celebration-continue]') : null;
    if (individualContinue && !reduced)
        individualContinue.disabled = true;
    dialog.addEventListener('cancel', event => event.preventDefault());
    dialog.addEventListener('click', event => {
        if (event.target === dialog)
            event.preventDefault();
    });
    activeDialog = dialog;
    activeRecord = preview ? null : record;
    const cleanupGridLayout = grouped ? layoutGroupedMedals(dialog) : () => { };
    if (!grouped)
        attachAchievementBadgeInteraction(dialog);
    dialog.querySelector('[data-celebration-continue]')?.addEventListener('click', () => void continueCelebration(dialog, record, preview));
    window.clearInterval(renewTimer);
    if (!preview)
        renewTimer = window.setInterval(() => {
            if (activeRecord?.id === record.id)
                void claimAchievementCelebration(record.id, sessionClaimant());
        }, 5 * 60 * 1000);
    let clearConfetti = () => { };
    let confettiTimer = 0;
    const entranceTurn = !grouped ? dialog.querySelector('.ppBadgeEntranceTurn') : null;
    const haptics = entranceTurn ? individualCelebrationHaptics(entranceTurn) : null;
    const animations = new Set();
    const entranceAnimations = new Set();
    if (grouped)
        void animateGroupedMedals(dialog, animations, () => { clearConfetti = confetti(dialog); });
    else {
        const finishEntrance = () => {
            if (!entranceTurn || dialog.classList.contains('ppCelebrationEntranceFinished'))
                return;
            dialog.classList.add('ppCelebrationEntranceFinished');
            if (individualContinue)
                individualContinue.disabled = false;
            haptics?.impact();
            confettiTimer = window.setTimeout(() => {
                clearConfetti = confetti(dialog);
                haptics?.crackles();
            }, 60);
        };
        if (reduced) {
            dialog.classList.add('ppCelebrationEntranceFinished');
            if (individualContinue)
                individualContinue.disabled = false;
            confettiTimer = window.setTimeout(() => { clearConfetti = confetti(dialog); }, 80);
        }
        else {
            const entranceScale = dialog.querySelector('.ppCelebrationEntranceScale');
            if (entranceTurn && entranceScale) {
                entranceTurn.style.transition = 'none';
                entranceTurn.style.transform = 'rotateY(0deg)';
                entranceScale.style.transition = 'none';
                entranceScale.style.transform = 'scale(.025)';
                haptics?.start(achievementIndividualEntranceDurationMs);
                const turnAnimation = entranceTurn.animate(achievementIndividualEntranceTurnFrames(), {
                    duration: achievementIndividualEntranceDurationMs,
                    easing: 'cubic-bezier(.12,.7,.22,1)',
                    fill: 'forwards',
                });
                const scaleAnimation = entranceScale.animate([
                    { transform: 'scale(.025)', offset: 0 },
                    { transform: 'scale(1.025)', offset: .74 },
                    { transform: 'scale(.985)', offset: .84 },
                    { transform: 'scale(1.012)', offset: .92 },
                    { transform: 'scale(1)', offset: 1 },
                ], {
                    duration: achievementIndividualEntranceDurationMs,
                    easing: 'cubic-bezier(.18,.68,.2,1)',
                    fill: 'forwards',
                });
                entranceAnimations.add(turnAnimation);
                entranceAnimations.add(scaleAnimation);
                void Promise.all([turnAnimation.finished, scaleAnimation.finished]).then(() => {
                    if (!dialog.open)
                        return;
                    // Both resting values are visually identical to the final animated frames.
                    // Disable interpolation before removing either WAAPI effect so no transform
                    // transition can normalize the accumulated full turns into a visible spin.
                    settleIndividualEntranceTransform(entranceTurn.style, () => turnAnimation.cancel(), 'rotateY(0deg)');
                    settleIndividualEntranceTransform(entranceScale.style, () => scaleAnimation.cancel(), 'scale(1)');
                    entranceAnimations.delete(turnAnimation);
                    entranceAnimations.delete(scaleAnimation);
                    dialog.classList.remove('ppCelebrationEntranceActive');
                    finishEntrance();
                }).catch(() => {
                    entranceAnimations.delete(turnAnimation);
                    entranceAnimations.delete(scaleAnimation);
                    haptics?.cancel();
                });
            }
            else {
                finishEntrance();
            }
        }
    }
    dialog.addEventListener('close', () => {
        window.clearTimeout(confettiTimer);
        clearConfetti();
        cleanupGridLayout();
        haptics?.cleanup();
        window.clearInterval(renewTimer);
        animations.forEach(animation => animation.cancel());
        entranceAnimations.forEach(animation => animation.cancel());
        entranceAnimations.clear();
        if (activeDialog === dialog) {
            activeDialog = null;
            activeRecord = null;
        }
    }, { once: true });
    if (!grouped)
        window.setTimeout(() => {
            if (dialog.open)
                dialog.querySelector('[data-celebration-continue]')?.focus({ preventScroll: true });
        }, reduced ? 0 : 1470);
    dialog.querySelectorAll('[data-group-inspect]').forEach(button => button.addEventListener('click', () => {
        inspectGroupedMedal(dialog, record, Number(button.dataset.groupInspect), button);
    }));
}
async function animateGroupedMedals(dialog, activeAnimations, playFinalConfetti) {
    const medals = [...dialog.querySelectorAll('.ppGroupMedalButton')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
        medals.forEach(medal => { medal.style.opacity = '1'; medal.style.transform = 'none'; });
    }
    else {
        const arrivals = medals.map((medal, index) => {
            const delay = achievementCelebrationArrivalDelay(index, medals.length);
            const animation = medal.animate([
                { transform: 'translate3d(0,-58px,0) scale(.78)', opacity: 0 },
                { transform: 'translate3d(0,3px,0) scale(1.035)', opacity: 1, offset: .78 },
                { transform: 'none', opacity: 1 },
            ], { duration: 430, delay, easing: 'cubic-bezier(.16,.76,.24,1)', fill: 'both' });
            activeAnimations.add(animation);
            return animation.finished.catch(() => undefined).then(() => {
                animation.cancel();
                activeAnimations.delete(animation);
                if (dialog.open) {
                    if (index < 6 && typeof navigator.vibrate === 'function') {
                        try {
                            navigator.vibrate(10);
                        }
                        catch { /* optional haptic feedback */ }
                    }
                    medal.style.opacity = '1';
                    medal.style.transform = 'none';
                    medal.classList.add('ppGroupMedalArrived');
                }
            });
        });
        await Promise.all(arrivals);
    }
    if (!dialog.open)
        return;
    playFinalConfetti();
    const continueButton = dialog.querySelector('[data-celebration-continue]');
    if (continueButton) {
        continueButton.disabled = false;
        continueButton.focus({ preventScroll: true });
    }
}
async function tryPlayNext() {
    if (activeDialog || !queued.size || navigation.page === 'review')
        return;
    if (document.querySelector('dialog[open]'))
        return;
    const record = queued.values().next().value;
    if (!record || claimBusy.has(record.id))
        return;
    claimBusy.add(record.id);
    try {
        if (await claimAchievementCelebration(record.id, sessionClaimant())) {
            queued.delete(record.id);
            window.clearTimeout(retryTimers.get(record.id));
            retryTimers.delete(record.id);
            await showRecord(record);
        }
        else {
            const wait = Math.max(5000, (Number(record.claimUntil || Date.now() + 60000) - Date.now()) + 250);
            if (!retryTimers.has(record.id))
                retryTimers.set(record.id, window.setTimeout(() => {
                    retryTimers.delete(record.id);
                    void tryPlayNext();
                }, Math.min(wait, 10 * 60 * 1000)));
        }
    }
    catch (error) {
        console.warn('Achievement celebration playback', error);
    }
    finally {
        claimBusy.delete(record.id);
    }
}
function updateRecords(records) {
    const alive = new Set();
    for (const record of records) {
        if (!eligible(record))
            continue;
        alive.add(record.id);
        if (record.id === activeRecord?.id)
            continue;
        queued.set(record.id, record);
        if (record.claimedBy && record.claimedBy !== claimant && Number(record.claimUntil || 0) > Date.now())
            continue;
    }
    for (const id of queued.keys())
        if (!alive.has(id))
            queued.delete(id);
    void tryPlayNext();
}
export function achievementCelebrationTesterMarkup() {
    if (!isAchievementDevelopmentPreview())
        return '';
    const choices = previewChoices();
    return `<section class="panel ppAchievementTester"><h2>Development Preview: Achievement Celebrations</h2><p class="muted">Previews use catalog medals and the real celebration renderer. They never write achievements, XP, or celebration records.</p><label for="ppAchievementPreviewMedal">Starting medal material and tier</label><select id="ppAchievementPreviewMedal">${choices.map((choice, index) => `<option value="${index}">${esc(choice.definition.name)}${choice.tier ? ` · Tier ${choice.tier}` : ''}</option>`).join('')}</select><label for="ppAchievementPreviewCount">Simulated achievement count: <strong data-preview-count>1</strong></label><input id="ppAchievementPreviewCount" type="range" min="1" max="30" step="1" value="1"><p class="muted" data-preview-count-note>One achievement previews the individual celebration.</p><button type="button" class="primary" data-preview-achievement>Preview Celebration</button></section>`;
}
function previewChoices() {
    const choices = [];
    for (const definition of achievementCatalog) {
        if (definition.milestones)
            definition.milestones.forEach((milestone, index) => choices.push({ definition, tier: index + 1, xp: milestone.xp }));
        else
            choices.push({ definition, xp: definition.xp });
    }
    return choices;
}
function startPreview() {
    const select = document.querySelector('#ppAchievementPreviewMedal');
    const slider = document.querySelector('#ppAchievementPreviewCount');
    if (!select || !isAchievementDevelopmentPreview())
        return;
    const choices = previewChoices();
    const selected = choices[Number(select.value)] || choices[0];
    const count = Math.max(1, Math.min(30, Math.floor(Number(slider?.value || 1))));
    const key = (choice) => `${choice.definition.id}:${choice.tier || 0}`;
    const representative = [
        { id: 'achievement-1', tier: 1 }, { id: 'achievement-1', tier: 4 }, { id: 'achievement-3', tier: 3 },
        { id: 'achievement-20' }, { id: 'achievement-37' }, { id: 'achievement-52' },
        { id: 'achievement-63' }, { id: 'achievement-64' },
    ].map(item => choices.find(choice => choice.definition.id === item.id && choice.tier === item.tier));
    const ordered = [selected, ...representative.filter((choice) => !!choice), ...choices]
        .filter((choice, index, all) => all.findIndex(candidate => key(candidate) === key(choice)) === index);
    const picked = ordered.slice(0, count);
    const unlocks = picked.map((choice, index) => ({
        id: `preview-unlock-${index}`,
        achievementId: choice.definition.id,
        ...(choice.tier ? { tier: choice.tier } : {}),
        xp: choice.xp,
        retroactive: false,
    }));
    const rewards = picked.map((choice, index) => ({ rewardId: `preview-reward-${index}`, xp: choice.xp, source: 'achievement' }));
    const totalXP = rewards.reduce((sum, reward) => sum + reward.xp, 0);
    const simulated = {
        id: `preview-${crypto.randomUUID()}`,
        unlocks,
        rewards,
        totalXP,
        retroactive: false,
    };
    if (activeDialog || document.querySelector('dialog[open]'))
        return;
    void showRecord(simulated, true);
}
export function attachAchievementCelebrations() {
    unsubscribe?.();
    unsubscribe = achievementReleaseConfiguration.officialReleaseEnabled
        ? subscribeAchievementCelebrations(updateRecords)
        : null;
    document.addEventListener('close', () => void tryPlayNext(), true);
    const observer = new MutationObserver(() => void tryPlayNext());
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('input', event => {
        const target = event.target;
        if (target.id !== 'ppAchievementPreviewCount')
            return;
        const count = Number(target.value);
        document.querySelector('[data-preview-count]').textContent = String(count);
        document.querySelector('[data-preview-count-note]').textContent = count === 1
            ? 'One achievement previews the individual celebration.'
            : `${count} achievements preview the combined celebration.`;
    });
    document.addEventListener('click', event => {
        if (event.target.closest('[data-preview-achievement]'))
            startPreview();
    });
    window.addEventListener('online', () => void tryPlayNext());
}
