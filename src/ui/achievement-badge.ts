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
export function achievementBadgeMarkup(definition: AchievementDefinition, options: BadgeFaceOptions & { interactive?: boolean; label?: string; requirement?: string; rarity?: number }) {
  const face = faceMarkup(definition, options);
  const metal = achievementBadgeMaterial(definition.badgeMetal, definition.milestones?.length || 1, options.tier);
  if (options.interactive) {
    const rarity = Number.isFinite(options.rarity) && options.rarity! > 0 && options.rarity! <= 100 ? ` data-achievement-rarity="${options.rarity}"` : '';
    return `<button type="button" class="ppAchievementBadge ppAchievementBadgeButton" data-shape="${definition.badgeShape}" data-metal="${metal}" data-metal-family="${definition.badgeMetal}" data-tier="${options.tier || 1}" data-achievement-id="${esc(definition.id)}" data-achievement-tier="${options.tier || ''}" data-achievement-requirement="${esc(options.requirement || definition.requirement)}"${rarity} aria-label="Inspect ${esc(options.label || definition.name)}">${face}</button>`;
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

/** Attach the shared pointer rotation controls to an embedded two-sided badge. */
export function attachAchievementBadgeInteraction(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('.ppBadgeStage');
  const badge = root.querySelector<HTMLElement>('.ppBadge3d');
  if (!stage || !badge) return;
  let yaw = 0;
  let pitch = 0;
  let pointer: { id: number; x: number; y: number; yaw: number; pitch: number } | null = null;
  let settleTimer = 0;
  const paint = () => {
    badge.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg)`;
    badge.style.setProperty('--ppBadgeLightX', `${50 + Math.sin(yaw * Math.PI / 180) * 30}%`);
    badge.style.setProperty('--ppBadgeLightY', `${42 + Math.sin(pitch * Math.PI / 180) * 20}%`);
    badge.style.setProperty('--ppBadgeIrisAngle', `${yaw}deg`);
  };
  stage.addEventListener('pointerdown', event => {
    if (root.classList.contains('ppCelebrationEntranceActive') && !root.classList.contains('ppCelebrationEntranceFinished')) return;
    if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
    stage.setPointerCapture(event.pointerId);
    badge.classList.add('ppBadgeDragging');
  });
  stage.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    yaw = pointer.yaw + (event.clientX - pointer.x) * .62;
    pitch = Math.max(-32, Math.min(32, pointer.pitch - (event.clientY - pointer.y) * .52));
    paint();
  });
  const end = (event: PointerEvent) => {
    if (!pointer || pointer.id !== event.pointerId) return;
    pointer = null;
    badge.classList.remove('ppBadgeDragging');
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('lostpointercapture', end);
  const settle = (nextYaw: number) => {
    window.clearTimeout(settleTimer);
    badge.classList.remove('ppBadgeDragging');
    badge.classList.add('ppBadgeSettling');
    yaw = nextYaw;
    pitch = 0;
    paint();
    settleTimer = window.setTimeout(() => badge.classList.remove('ppBadgeSettling'), 430);
  };
  root.querySelectorAll<HTMLButtonElement>('[data-badge-front]').forEach(button => button.addEventListener('click', () => settle(0)));
  root.querySelectorAll<HTMLButtonElement>('[data-badge-back]').forEach(button => button.addEventListener('click', () => settle(Math.round((yaw - 180) / 360) * 360 + 180)));
  if (root instanceof HTMLDialogElement) root.addEventListener('close', () => window.clearTimeout(settleTimer), { once: true });
}

export function openAchievementBadgeViewer(
  definition: AchievementDefinition,
  tier: number | undefined,
  requirement: string,
  rarity?: number,
  onClose?: () => void,
) {
  const tierLabel = tier ? `<small class="ppBadgeViewerTier">Tier ${tier}</small>` : '';
  const rarityLabel = Number.isFinite(rarity) && rarity! > 0 && rarity! <= 100
    ? `<small class="ppBadgeViewerRarity">${rarity! < .05 ? '&lt;0.1' : rarity!.toFixed(1)}% of players earned this</small>` : '';
  const label = tier ? `${definition.name}, tier ${tier}` : definition.name;
  const dialog = v61dialog(
    `<section class="ppBadgeViewer" aria-label="Interactive achievement badge viewer"><button type="button" class="ppBadgeViewerClose" aria-label="Close badge viewer" data-badge-close>×</button>${achievementBadgeViewerMarkup(definition, tier)}<p class="ppBadgeInstruction">Hold and drag to rotate the badge</p><h2>${esc(definition.name)}</h2>${tierLabel}<p class="ppBadgeRequirement">${esc(requirement)}</p>${rarityLabel}<div class="ppBadgeControls"><button type="button" data-badge-front>Front</button><button type="button" data-badge-back>Back</button><button type="button" data-badge-close>Close</button></div></section>`,
  );
  dialog.classList.add('ppBadgeDialog');
  dialog.setAttribute('aria-label', `${label} achievement badge`);
  const stage = dialog.querySelector<HTMLElement>('.ppBadgeStage');
  stage?.setAttribute('tabindex', '-1');
  stage?.focus({ preventScroll: true });
  attachAchievementBadgeInteraction(dialog);
  dialog.querySelectorAll<HTMLButtonElement>('[data-badge-close]').forEach(button => button.addEventListener('click', () => dialog.close()));
  if (onClose) dialog.addEventListener('close', onClose, { once: true });
}
