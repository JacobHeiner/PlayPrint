import type { AchievementDefinition } from '../domain/achievement-catalog.js';
import { achievementBadgeMaterial } from '../domain/achievement-metal.js';
import { esc, v61dialog } from './dom.js';

type BadgeFaceOptions = { tier?: number; earned: boolean; side?: 'front' | 'back' };

function faceMarkup(definition: AchievementDefinition, options: BadgeFaceOptions) {
  const side = options.side || 'front';
  const tier = options.tier || 1;
  const metal = achievementBadgeMaterial(definition.badgeMetal, definition.milestones?.length || 1, tier);
  const artwork = side === 'back'
    ? '<span class="ppBadgeReverseRelief" aria-hidden="true"></span>'
    : options.earned
      ? `<img class="ppBadgeArtwork" src="./${esc(definition.artworkPath)}" alt="${esc(definition.name)} badge" loading="lazy" decoding="async">`
      : '<span class="ppBadgeQuestion" aria-hidden="true">?</span>';
  return `<span class="ppBadgeFace ppBadgeFace${side === 'back' ? 'Back' : 'Front'}" data-shape="${definition.badgeShape}" data-metal="${metal}" data-metal-family="${definition.badgeMetal}" data-tier="${tier}"><span class="ppBadgeInset">${artwork}</span><span class="ppBadgeShine" aria-hidden="true"></span></span>`;
}

/** Shared badge faces are used by collection entries, the viewer and later celebrations. */
export function achievementBadgeMarkup(definition: AchievementDefinition, options: BadgeFaceOptions & { interactive?: boolean; label?: string; requirement?: string; rarity?: number; earnedTiers?: { tier: number; requirement: string; rarity?: number }[] }) {
  const face = faceMarkup(definition, options);
  const metal = achievementBadgeMaterial(definition.badgeMetal, definition.milestones?.length || 1, options.tier);
  if (options.interactive) {
    const rarity = Number.isFinite(options.rarity) && options.rarity! > 0 && options.rarity! <= 100 ? ` data-achievement-rarity="${options.rarity}"` : '';
    const earnedTiers = options.earnedTiers?.length ? ` data-achievement-earned-tiers="${esc(JSON.stringify(options.earnedTiers))}"` : '';
    return `<button type="button" class="ppAchievementBadge ppAchievementBadgeButton" data-shape="${definition.badgeShape}" data-metal="${metal}" data-metal-family="${definition.badgeMetal}" data-tier="${options.tier || 1}" data-achievement-id="${esc(definition.id)}" data-achievement-tier="${options.tier || ''}" data-achievement-requirement="${esc(options.requirement || definition.requirement)}"${rarity}${earnedTiers} aria-label="Inspect ${esc(options.label || definition.name)}">${face}</button>`;
  }
  return `<span class="ppAchievementBadge" data-shape="${definition.badgeShape}" data-metal="${metal}" data-metal-family="${definition.badgeMetal}" data-tier="${options.tier || 1}">${face}</span>`;
}

/** Same two-sided medal renderer is embedded in both the viewer and celebration. */
export function achievementBadgeViewerMarkup(definition: AchievementDefinition, tier?: number) {
  const front = faceMarkup(definition, { tier, earned: true });
  const back = faceMarkup(definition, { tier, earned: true, side: 'back' });
  const metal = achievementBadgeMaterial(definition.badgeMetal, definition.milestones?.length || 1, tier);
  return `<div class="ppBadgeStage" aria-label="Drag to rotate the achievement badge"><div class="ppBadge3d" data-shape="${definition.badgeShape}" data-metal="${metal}" data-metal-family="${definition.badgeMetal}" data-tier="${tier || 1}">${front}${back}</div></div>`;
}

interface BadgeInteractionState {
  stage: HTMLElement;
  badge: HTMLElement;
  yaw: number;
  pitch: number;
  pointer: { id: number; x: number; y: number; yaw: number; pitch: number } | null;
  settleTimer: number;
}

const badgeInteractions = new WeakMap<HTMLElement, BadgeInteractionState>();

/** Attach or retarget the shared pointer rotation controls to a two-sided badge. */
export function attachAchievementBadgeInteraction(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('.ppBadgeStage');
  const badge = stage?.querySelector<HTMLElement>('.ppBadge3d');
  if (!stage || !badge) return;
  let state = badgeInteractions.get(root);
  if (state && state.stage === stage) return;
  const bindStage = (targetStage: HTMLElement, interaction: BadgeInteractionState) => {
    targetStage.addEventListener('pointerdown', event => {
      if (root.classList.contains('ppCelebrationEntranceActive') && !root.classList.contains('ppCelebrationEntranceFinished')) return;
      if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.preventDefault();
      interaction.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: interaction.yaw, pitch: interaction.pitch };
      targetStage.setPointerCapture(event.pointerId);
      interaction.badge.classList.add('ppBadgeDragging');
    });
    targetStage.addEventListener('pointermove', event => {
      const pointer = interaction.pointer;
      if (!pointer || pointer.id !== event.pointerId) return;
      interaction.yaw = pointer.yaw + (event.clientX - pointer.x) * .62;
      interaction.pitch = Math.max(-32, Math.min(32, pointer.pitch - (event.clientY - pointer.y) * .52));
      paint(interaction);
    });
    const end = (event: PointerEvent) => {
      if (!interaction.pointer || interaction.pointer.id !== event.pointerId) return;
      interaction.pointer = null;
      interaction.badge.classList.remove('ppBadgeDragging');
    };
    targetStage.addEventListener('pointerup', end);
    targetStage.addEventListener('pointercancel', end);
    targetStage.addEventListener('lostpointercapture', end);
  };
  const paint = (interaction: BadgeInteractionState) => {
    interaction.badge.style.transform = `rotateX(${interaction.pitch}deg) rotateY(${interaction.yaw}deg)`;
    interaction.badge.style.setProperty('--ppBadgeLightX', `${50 + Math.sin(interaction.yaw * Math.PI / 180) * 30}%`);
    interaction.badge.style.setProperty('--ppBadgeLightY', `${42 + Math.sin(interaction.pitch * Math.PI / 180) * 20}%`);
    interaction.badge.style.setProperty('--ppBadgeIrisAngle', `${interaction.yaw}deg`);
  };
  const settle = (interaction: BadgeInteractionState, nextYaw: number) => {
    window.clearTimeout(interaction.settleTimer);
    interaction.badge.classList.remove('ppBadgeDragging');
    interaction.badge.classList.add('ppBadgeSettling');
    interaction.yaw = nextYaw;
    interaction.pitch = 0;
    paint(interaction);
    interaction.settleTimer = window.setTimeout(() => interaction.badge.classList.remove('ppBadgeSettling'), 430);
  };
  if (!state) {
    state = { stage, badge, yaw: 0, pitch: 0, pointer: null, settleTimer: 0 };
    badgeInteractions.set(root, state);
    root.addEventListener('click', event => {
      const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-badge-front], [data-badge-back]');
      if (!target) return;
      const interaction = badgeInteractions.get(root);
      if (!interaction) return;
      if (target.hasAttribute('data-badge-front')) settle(interaction, 0);
      else settle(interaction, Math.round((interaction.yaw - 180) / 360) * 360 + 180);
    });
    if (root instanceof HTMLDialogElement) root.addEventListener('close', () => {
      const interaction = badgeInteractions.get(root);
      if (interaction) window.clearTimeout(interaction.settleTimer);
      badgeInteractions.delete(root);
    }, { once: true });
  } else {
    window.clearTimeout(state.settleTimer);
    state.stage = stage;
    state.badge = badge;
    state.yaw = 0;
    state.pitch = 0;
    state.pointer = null;
    state.settleTimer = 0;
  }
  bindStage(stage, state);
  paint(state);
}

export function openAchievementBadgeViewer(
  definition: AchievementDefinition,
  tier: number | undefined,
  requirement: string,
  rarity?: number,
  onClose?: () => void,
  earnedTiers?: { tier: number; requirement: string; rarity?: number }[],
) {
  const rarityLabel = Number.isFinite(rarity) && rarity! > 0 && rarity! <= 100
    ? `<small class="ppBadgeViewerRarity">${rarity! < .05 ? '&lt;0.1' : rarity!.toFixed(1)}% of players earned this</small>` : '';
  const label = tier ? `${definition.name}, tier ${tier}` : definition.name;
  const hasTierNavigation = !!definition.milestones && !!earnedTiers && earnedTiers.length > 1;
  const medalMarkup = (selectedTier?: number) => achievementBadgeViewerMarkup(definition, selectedTier);
  const viewerTierLabel = (selectedTier?: number) => selectedTier ? `<small class="ppBadgeViewerTier">Tier ${selectedTier}</small>` : '';
  const tierButtons = hasTierNavigation
    ? '<button type="button" class="ppBadgeTierArrow" data-badge-tier-previous aria-label="Previous earned tier">‹</button>' + medalMarkup(tier) + '<button type="button" class="ppBadgeTierArrow" data-badge-tier-next aria-label="Next earned tier">›</button>'
    : medalMarkup(tier);
  const dialog = v61dialog(
    `<section class="ppBadgeViewer" aria-label="Interactive achievement badge viewer" data-achievement-id="${esc(definition.id)}"><button type="button" class="ppBadgeViewerClose" aria-label="Close badge viewer" data-badge-close>×</button><div class="ppBadgeTierViewport${hasTierNavigation ? ' ppBadgeTierNavigable' : ''}">${tierButtons}</div><p class="ppBadgeInstruction">Hold and drag to rotate the badge</p><h2 data-badge-name>${esc(definition.name)}</h2><span data-badge-tier-label>${viewerTierLabel(tier)}</span><p class="ppBadgeRequirement" data-badge-requirement>${esc(requirement)}</p><span data-badge-rarity>${rarityLabel}</span><div class="ppBadgeControls"><button type="button" data-badge-front>Front</button><button type="button" data-badge-back>Back</button><button type="button" data-badge-close>Close</button></div></section>`,
  );
  dialog.classList.add('ppBadgeDialog');
  dialog.setAttribute('aria-label', `${label} achievement badge`);
  const stage = dialog.querySelector<HTMLElement>('.ppBadgeStage');
  stage?.setAttribute('tabindex', '-1');
  stage?.focus({ preventScroll: true });
  attachAchievementBadgeInteraction(dialog);
  dialog.querySelectorAll<HTMLButtonElement>('[data-badge-close]').forEach(button => button.addEventListener('click', () => dialog.close()));
  if (hasTierNavigation && earnedTiers) {
    let selected = Math.max(0, earnedTiers.findIndex(item => item.tier === tier));
    const updateNavigation = () => {
      const previous = dialog.querySelector<HTMLButtonElement>('[data-badge-tier-previous]');
      const next = dialog.querySelector<HTMLButtonElement>('[data-badge-tier-next]');
      if (previous) previous.disabled = selected <= 0;
      if (next) next.disabled = selected >= earnedTiers.length - 1;
    };
    const navigate = (direction: -1 | 1) => {
      const nextIndex = selected + direction;
      if (nextIndex < 0 || nextIndex >= earnedTiers.length) return;
      selected = nextIndex;
      const selectedMedal = earnedTiers[selected];
      const viewport = dialog.querySelector<HTMLElement>('.ppBadgeTierViewport');
      const currentStage = viewport?.querySelector<HTMLElement>('.ppBadgeStage');
      if (!viewport || !currentStage) return;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reducedMotion) {
        const outgoing = currentStage.cloneNode(true) as HTMLElement;
        outgoing.classList.add('ppBadgeTierOutgoing');
        outgoing.setAttribute('aria-hidden', 'true');
        outgoing.inert = true;
        viewport.append(outgoing);
        const outward = direction > 0 ? -1 : 1;
        outgoing.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${outward * 36}px)` }], { duration: 240, easing: 'cubic-bezier(.22,.7,.24,1)' }).onfinish = () => outgoing.remove();
      }
      const stageMarkup = medalMarkup(selectedMedal.tier).replace('class="ppBadgeStage"', `class="ppBadgeStage${reducedMotion ? '' : ' ppBadgeTierIncoming'}"`);
      currentStage.outerHTML = stageMarkup;
      const incomingStage = viewport.querySelector<HTMLElement>('.ppBadgeStage:not(.ppBadgeTierOutgoing)');
      if (incomingStage && !reducedMotion) {
        const from = direction > 0 ? 36 : -36;
        incomingStage.animate([{ transform: `translateX(${from}px)` }, { transform: 'translateX(0)' }], { duration: 240, easing: 'cubic-bezier(.22,.7,.24,1)' });
      }
      const tierNode = dialog.querySelector<HTMLElement>('[data-badge-tier-label]');
      const requirementNode = dialog.querySelector<HTMLElement>('[data-badge-requirement]');
      const rarityNode = dialog.querySelector<HTMLElement>('[data-badge-rarity]');
      if (tierNode) tierNode.innerHTML = viewerTierLabel(selectedMedal.tier);
      if (requirementNode) requirementNode.textContent = selectedMedal.requirement;
      if (rarityNode) rarityNode.innerHTML = Number.isFinite(selectedMedal.rarity) && selectedMedal.rarity! > 0 && selectedMedal.rarity! <= 100
        ? `<small class="ppBadgeViewerRarity">${selectedMedal.rarity! < .05 ? '&lt;0.1' : selectedMedal.rarity!.toFixed(1)}% of players earned this</small>` : '';
      attachAchievementBadgeInteraction(dialog);
      updateNavigation();
    };
    dialog.querySelector<HTMLButtonElement>('[data-badge-tier-previous]')?.addEventListener('click', () => navigate(-1));
    dialog.querySelector<HTMLButtonElement>('[data-badge-tier-next]')?.addEventListener('click', () => navigate(1));
    updateNavigation();
  }
  if (onClose) dialog.addEventListener('close', onClose, { once: true });
}
