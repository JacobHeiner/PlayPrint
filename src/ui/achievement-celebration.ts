import { achievementsById, achievementCatalog, type AchievementDefinition } from '../domain/achievement-catalog.js';
import {
  claimAchievementCelebration,
  acknowledgeAchievementCelebration,
  subscribeAchievementCelebrations,
  type AchievementCelebrationRecord,
} from '../services/achievement-store.js';
import { achievementBadgeViewerMarkup, attachAchievementBadgeInteraction } from './achievement-badge.js';
import { esc, v61dialog } from './dom.js';
import { navigation } from '../state/navigation.js';

let unsubscribe: (() => void) | null = null;
let activeDialog: HTMLDialogElement | null = null;
let activeRecord: AchievementCelebrationRecord | null = null;
let claimant = '';
let renewTimer = 0;
let retryTimers = new Map<string, number>();
let queued = new Map<string, AchievementCelebrationRecord>();
let claimBusy = new Set<string>();

function sessionClaimant() {
  if (claimant) return claimant;
  try {
    claimant = sessionStorage.getItem('playprint.achievementCelebrationSession') || crypto.randomUUID();
    sessionStorage.setItem('playprint.achievementCelebrationSession', claimant);
  } catch {
    claimant = crypto.randomUUID();
  }
  return claimant;
}

function eligible(record: AchievementCelebrationRecord) {
  return !record.acknowledgedAt && record.retroactive !== true && Array.isArray(record.unlocks) && record.unlocks.length === 1;
}

function requirementFor(definition: AchievementDefinition, tier?: number) {
  const milestone = tier ? definition.milestones?.[tier - 1] : undefined;
  if (!milestone) return definition.requirement;
  const match = definition.requirement.match(/^(.+?)\.$/);
  return `${match?.[1] || definition.requirement} (${milestone.count.toLocaleString()})`;
}

function rewardXP(record: AchievementCelebrationRecord) {
  return record.rewards.reduce((sum, reward) => sum + (reward.source === 'achievement' || reward.source === 'collection' ? Math.max(0, reward.xp || 0) : 0), 0);
}

function confetti(dialog: HTMLDialogElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const host = dialog.querySelector<HTMLElement>('.ppCelebrationConfetti');
  if (!host) return;
  const colors = ['#ffd166', '#66d9c8', '#7aa9ff', '#f28fbd', '#ffffff'];
  for (let i = 0; i < 24; i += 1) {
    const piece = document.createElement('i');
    piece.style.setProperty('--confetti-x', `${(Math.random() - .5) * 300}px`);
    piece.style.setProperty('--confetti-y', `${90 + Math.random() * 150}px`);
    piece.style.setProperty('--confetti-delay', `${Math.random() * 150}ms`);
    piece.style.setProperty('--confetti-color', colors[i % colors.length]);
    host.append(piece);
    window.setTimeout(() => piece.remove(), 1400);
  }
}

function createCelebrationMarkup(definition: AchievementDefinition, tier: number | undefined, xp: number, preview = false) {
  const label = tier ? `Tier ${tier}` : 'Achievement';
  return `<section class="ppAchievementCelebration" aria-labelledby="ppCelebrationTitle">
    <div class="ppCelebrationConfetti" aria-hidden="true"></div>
    <p class="ppCelebrationEyebrow">${preview ? 'Development Preview' : 'Achievement Unlocked'}</p>
    <div class="ppCelebrationMedalWrap">${achievementBadgeViewerMarkup(definition, tier)}</div>
    <div class="ppCelebrationDetails">
      <h2 id="ppCelebrationTitle">${esc(definition.name)}</h2>
      ${tier ? `<strong class="ppCelebrationTier">${label}</strong>` : ''}
      <p class="ppCelebrationRequirement">${esc(requirementFor(definition, tier))}</p>
      <p class="ppCelebrationXP">+${xp.toLocaleString()} XP</p>
      <p class="ppBadgeInstruction">Drag the medal to inspect both sides</p>
      <div class="ppBadgeControls"><button type="button" data-badge-front>Front</button><button type="button" data-badge-back>Back</button></div>
      <button type="button" class="primary ppCelebrationContinue" data-celebration-continue>Continue</button>
      <p class="ppCelebrationError" role="status" aria-live="polite"></p>
    </div>
  </section>`;
}

function destinationButton() {
  if (navigation.page === 'section' && navigation.section === 'Achievements') {
    const achievements = document.querySelector<HTMLElement>('[data-section="Achievements"]');
    if (achievements && achievements.getClientRects().length) return achievements;
  }
  const profile = document.querySelector<HTMLElement>('[data-shell="profile"]');
  return profile && profile.getClientRects().length ? profile : null;
}

async function continueCelebration(dialog: HTMLDialogElement, record: AchievementCelebrationRecord, preview: boolean) {
  const button = dialog.querySelector<HTMLButtonElement>('[data-celebration-continue]');
  const error = dialog.querySelector<HTMLElement>('.ppCelebrationError');
  if (button) button.disabled = true;
  let acknowledged = preview;
  try {
    if (!preview) acknowledged = await acknowledgeAchievementCelebration(record.id);
  } catch {
    acknowledged = false;
  }
  if (!acknowledged) {
    if (button) button.disabled = false;
    if (error) error.textContent = 'Could not save this celebration yet. Please try Continue again when connected.';
    return;
  }
  queued.delete(record.id);
  window.clearTimeout(retryTimers.get(record.id));
  retryTimers.delete(record.id);
  window.clearInterval(renewTimer);
  const medal = dialog.querySelector<HTMLElement>('.ppCelebrationMedalWrap');
  const target = destinationButton();
  if (medal && target && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const from = medal.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    dialog.classList.add('ppCelebrationLeaving');
    const flight = medal.animate([
      { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
      { transform: `translate3d(${dx}px,${dy}px,0) scale(.08)`, opacity: .1 },
    ], { duration: 650, easing: 'cubic-bezier(.2,.72,.25,1)', fill: 'forwards' });
    await flight.finished.catch(() => undefined);
    target.classList.remove('ppCelebrationDestinationBounce');
    void target.offsetWidth;
    target.classList.add('ppCelebrationDestinationBounce');
    window.setTimeout(() => target.classList.remove('ppCelebrationDestinationBounce'), 600);
  }
  if (dialog.open) dialog.close();
  if (activeDialog === dialog) {
    activeDialog = null;
    activeRecord = null;
  }
  window.setTimeout(tryPlayNext, 0);
}

async function showRecord(record: AchievementCelebrationRecord, preview = false) {
  const unlock = record.unlocks[0];
  const definition = achievementsById.get(unlock.achievementId);
  if (!definition) return;
  const dialog = v61dialog(createCelebrationMarkup(definition, unlock.tier, preview ? unlock.xp : rewardXP(record), preview));
  dialog.classList.add('ppAchievementCelebrationDialog');
  dialog.setAttribute('aria-label', `Achievement unlocked: ${definition.name}`);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) dialog.classList.add('ppCelebrationReducedMotion');
  dialog.addEventListener('cancel', event => event.preventDefault());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) event.preventDefault();
  });
  activeDialog = dialog;
  activeRecord = preview ? null : record;
  attachAchievementBadgeInteraction(dialog);
  dialog.querySelector<HTMLButtonElement>('[data-celebration-continue]')?.addEventListener('click', () => void continueCelebration(dialog, record, preview));
  const playConfetti = () => confetti(dialog);
  const confettiTimer = window.setTimeout(playConfetti, reduced ? 80 : 1180);
  window.clearInterval(renewTimer);
  if (!preview) renewTimer = window.setInterval(() => {
    if (activeRecord?.id === record.id) void claimAchievementCelebration(record.id, sessionClaimant());
  }, 5 * 60 * 1000);
  if (!reduced) {
    const medal = dialog.querySelector<HTMLElement>('.ppCelebrationMedalWrap');
    const face = dialog.querySelector<HTMLElement>('.ppCelebrationMedalWrap .ppBadge3d');
    medal?.addEventListener('animationend', () => face?.classList.add('ppCelebrationEntranceSettled'), { once: true });
  }
  dialog.addEventListener('close', () => {
    window.clearTimeout(confettiTimer);
    window.clearInterval(renewTimer);
    if (activeDialog === dialog) { activeDialog = null; activeRecord = null; }
  }, { once: true });
  window.setTimeout(() => {
    if (dialog.open) dialog.querySelector<HTMLButtonElement>('[data-celebration-continue]')?.focus({ preventScroll: true });
  }, reduced ? 0 : 1250);
}

async function tryPlayNext() {
  if (activeDialog || !queued.size || navigation.page === 'review') return;
  if (document.querySelector('dialog[open]')) return;
  const record = queued.values().next().value as AchievementCelebrationRecord | undefined;
  if (!record || claimBusy.has(record.id)) return;
  claimBusy.add(record.id);
  try {
    if (await claimAchievementCelebration(record.id, sessionClaimant())) {
      queued.delete(record.id);
      window.clearTimeout(retryTimers.get(record.id));
      retryTimers.delete(record.id);
      await showRecord(record);
    } else {
      const wait = Math.max(5000, (Number(record.claimUntil || Date.now() + 60000) - Date.now()) + 250);
      if (!retryTimers.has(record.id)) retryTimers.set(record.id, window.setTimeout(() => {
        retryTimers.delete(record.id);
        void tryPlayNext();
      }, Math.min(wait, 10 * 60 * 1000)));
    }
  } catch (error) {
    console.warn('Achievement celebration playback', error);
  } finally {
    claimBusy.delete(record.id);
  }
}

function updateRecords(records: AchievementCelebrationRecord[]) {
  const alive = new Set<string>();
  for (const record of records) {
    if (!eligible(record)) continue;
    alive.add(record.id);
    if (record.id === activeRecord?.id) continue;
    queued.set(record.id, record);
    if (record.claimedBy && record.claimedBy !== claimant && Number(record.claimUntil || 0) > Date.now()) continue;
  }
  for (const id of queued.keys()) if (!alive.has(id)) queued.delete(id);
  void tryPlayNext();
}

function isDevelopmentPreview() {
  const params = new URLSearchParams(location.search);
  return location.hostname === 'localhost' || location.hostname === '127.0.0.1' || params.get('devPreview') === 'achievement-celebration';
}

export function achievementCelebrationTesterMarkup() {
  if (!isDevelopmentPreview()) return '';
  const choices = previewChoices();
  return `<section class="panel ppAchievementTester"><h2>Development Preview: Achievement Celebrations</h2><p class="muted">Previews use the real medal renderer and never write achievements, XP, or celebration records.</p><label for="ppAchievementPreviewMedal">Medal material and tier</label><select id="ppAchievementPreviewMedal">${choices.map((choice, index) => `<option value="${index}">${esc(choice.definition.name)}${choice.tier ? ` · Tier ${choice.tier}` : ''}</option>`).join('')}</select><label for="ppAchievementPreviewCount">Simulated achievement count: <strong data-preview-count>1</strong></label><input id="ppAchievementPreviewCount" type="range" min="1" max="30" step="1" value="1"><p class="muted" data-preview-count-note>Individual preview is available. Grouped previews will be added in Phase 5.</p><button type="button" class="primary" data-preview-achievement>Preview Celebration</button></section>`;
}

function previewChoices(): { definition: AchievementDefinition; tier?: number; xp: number }[] {
  const choices: { definition: AchievementDefinition; tier?: number; xp: number }[] = [];
  for (const definition of achievementCatalog) {
    if (definition.milestones) definition.milestones.forEach((milestone, index) =>
      choices.push({ definition, tier: index + 1, xp: milestone.xp }));
    else choices.push({ definition, xp: definition.xp });
  }
  return choices;
}

function startPreview() {
  const select = document.querySelector<HTMLSelectElement>('#ppAchievementPreviewMedal');
  if (!select || !isDevelopmentPreview()) return;
  const choices = previewChoices();
  const selected = choices[Number(select.value)] || choices[0];
  const simulated: AchievementCelebrationRecord = {
    id: `preview-${crypto.randomUUID()}`,
    unlocks: [{ id: 'preview', achievementId: selected.definition.id, ...(selected.tier ? { tier: selected.tier } : {}), xp: selected.xp, retroactive: false }],
    rewards: [{ rewardId: 'preview-reward', xp: selected.xp, source: 'achievement' }],
    totalXP: selected.xp,
    retroactive: false,
  };
  if (activeDialog || document.querySelector('dialog[open]')) return;
  void showRecord(simulated, true);
}

export function attachAchievementCelebrations() {
  unsubscribe?.();
  unsubscribe = subscribeAchievementCelebrations(updateRecords);
  document.addEventListener('close', () => void tryPlayNext(), true);
  const observer = new MutationObserver(() => void tryPlayNext());
  observer.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('input', event => {
    const target = event.target as HTMLInputElement;
    if (target.id !== 'ppAchievementPreviewCount') return;
    const count = Number(target.value);
    document.querySelector<HTMLElement>('[data-preview-count]')!.textContent = String(count);
    document.querySelector<HTMLElement>('[data-preview-count-note]')!.textContent = count > 1
      ? 'This selector is ready for Phase 5. Preview Celebration still previews one selected medal.'
      : 'Individual preview is available. Grouped previews will be added in Phase 5.';
  });
  document.addEventListener('click', event => {
    if ((event.target as Element).closest('[data-preview-achievement]')) startPreview();
  });
  window.addEventListener('online', () => void tryPlayNext());
}
