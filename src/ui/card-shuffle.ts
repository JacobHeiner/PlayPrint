/** PlayPrint Card Shuffle: front/preview rendering stays independent of review content. */
export const cardShuffleDuration = 520;
const handoff = .48;
const ease = 'cubic-bezier(.2,.62,.27,1)';
const stageSelector = '[data-card-shuffle]';

export function shuffleIntent(dx: number, dy: number): 'horizontal' | 'vertical' | 'pending' {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return 'pending';
  if (Math.abs(dx) > Math.abs(dy) * 1.3) return 'horizontal';
  return Math.abs(dy) >= 9 ? 'vertical' : 'pending';
}

export function commitsShuffle(distance: number, width: number, velocity: number) {
  const traveled = Math.abs(distance);
  return traveled >= Math.min(105, width * .26) ||
    (traveled >= 32 && Math.sign(distance) === Math.sign(velocity) && Math.abs(velocity) >= .53);
}

export function shuffleTransform(distance: number, width: number) {
  const angle = Math.max(-45, Math.min(45, distance / Math.max(1, width * .72) * 45));
  return `translateX(${distance}px) rotate(${angle}deg)`;
}

type Gesture = {
  stage: HTMLElement; id: number; x: number; y: number;
  previousX: number; previousAt: number; dx: number; claimed: boolean;
};

export function bindCardShuffle(root: HTMLElement, advance: (stage: HTMLElement) => void) {
  let gesture: Gesture | undefined;
  let busy = false;
  let suppress: { until: number; x: number; y: number } | undefined;
  const view = root.ownerDocument.defaultView!;
  const reduced = () => view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const frontOf = (stage: HTMLElement) => stage.querySelector<HTMLElement>('[data-card-shuffle-front]')!;
  const idle = 'translateX(0px) rotate(0deg)';

  function preview(stage: HTMLElement) {
    const prior = stage.querySelector<HTMLElement>('[data-card-shuffle-preview]');
    if (prior) return prior;
    const template = stage.querySelector<HTMLTemplateElement>('template[data-card-shuffle-next]');
    if (!template) return;
    const window = root.ownerDocument.createElement('div');
    window.dataset.cardShufflePreviewWindow = '';
    const under = root.ownerDocument.createElement('div');
    under.dataset.cardShufflePreview = '';
    under.inert = true;
    under.setAttribute('aria-hidden', 'true');
    under.append(template.content.cloneNode(true));
    under.querySelectorAll('[data-home-post]').forEach(card => card.removeAttribute('data-home-post'));
    stage.dataset.cardShuffleActive = '';
    window.append(under);
    stage.prepend(window);
    return under;
  }

  function paint(stage: HTMLElement, dx: number, width: number) {
    if (reduced()) return;
    const under = preview(stage);
    const progress = Math.min(1, Math.abs(dx) / Math.max(1, width * .7));
    if (under) under.style.transform = `translateY(${(1 - progress) * 5}px) scale(${.97 + progress * .03})`;
    frontOf(stage).style.transform = shuffleTransform(dx, width);
  }

  async function finish(stage: HTMLElement, dx: number, commit: boolean) {
    const front = frontOf(stage);
    if (!front || !stage.isConnected) return;
    busy = true;
    const width = stage.getBoundingClientRect().width;
    const side = Math.sign(dx) || 1;
    const under = commit && !reduced() ? preview(stage) : stage.querySelector<HTMLElement>('[data-card-shuffle-preview]');
    const animations: Animation[] = [];
    try {
      if (!reduced() && typeof front.animate === 'function') {
        const from = front.style.transform || idle;
        if (commit && under) {
          const primaryHeight = stage.getBoundingClientRect().height;
          const incomingHeight = under.getBoundingClientRect().height;
          const out = shuffleTransform(side * width * .78, width);
          const duration = cardShuffleDuration;
          animations.push(
            front.animate([
              { transform: from, zIndex: 2, offset: 0, easing: ease },
              { transform: out, zIndex: 2, offset: handoff - .01 },
              { transform: out, zIndex: 0, offset: handoff, easing: ease },
              { transform: idle, zIndex: 0, offset: 1 },
            ], { duration, fill: 'forwards' }),
            under.animate([
              { transform: under.style.transform || 'translateY(5px) scale(.97)', zIndex: 1, offset: 0 },
              { transform: 'translateY(0px) scale(1)', zIndex: 1, offset: handoff },
              { transform: 'translateY(0px) scale(1)', zIndex: 1, offset: 1 },
            ], { duration, easing: ease, fill: 'forwards' }),
          );
          // Lift the stack’s own context during the outward motion. Drop it
          // at the same instant the outgoing card slips behind the preview.
          const changeHeight = incomingHeight && Math.abs(incomingHeight - primaryHeight) > 1;
          const before = changeHeight ? { height: `${primaryHeight}px` } : {};
          const after = changeHeight ? { height: `${incomingHeight}px` } : {};
          animations.push(stage.animate([
            { ...before, zIndex: 8, offset: 0 },
            { ...before, zIndex: 8, offset: handoff - .01 },
            { ...before, zIndex: 0, offset: handoff, easing: ease },
            { ...after, zIndex: 0, offset: 1 },
          ], { duration, fill: 'forwards' }));
        } else if (front.style.transform) {
          animations.push(front.animate([{ transform: from }, { transform: idle }], {
            duration: 185, easing: ease, fill: 'forwards',
          }));
        }
        await Promise.allSettled(animations.map(animation => animation.finished));
      }
      if (commit && stage.isConnected) advance(stage);
    } finally {
      animations.forEach(animation => animation.cancel());
      front.style.removeProperty('transform');
      stage.querySelector('[data-card-shuffle-preview-window]')?.remove();
      delete stage.dataset.cardShuffleActive;
      busy = false;
    }
  }

  root.addEventListener('pointerdown', event => {
    if (busy || gesture || !event.isPrimary || event.button !== 0) return;
    const stage = (event.target as Element).closest<HTMLElement>(stageSelector);
    if (!stage || (event.target as Element).closest('input, textarea, select, [contenteditable=true]')) return;
    gesture = { stage, id: event.pointerId, x: event.clientX, y: event.clientY,
      previousX: event.clientX, previousAt: event.timeStamp, dx: 0, claimed: false };
    suppress = undefined;
  });
  root.addEventListener('pointermove', event => {
    const drag = gesture;
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.stage.isConnected) { gesture = undefined; return; }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.claimed) {
      const intent = shuffleIntent(dx, dy);
      if (intent === 'vertical') { gesture = undefined; return; }
      if (intent === 'pending') return;
      drag.claimed = true;
      try { drag.stage.setPointerCapture?.(event.pointerId); } catch { /* A cancelled or synthetic stream cannot be captured. */ }
    }
    if (event.cancelable) event.preventDefault();
    drag.dx = dx;
    if (event.timeStamp - drag.previousAt > 45) {
      drag.previousX = event.clientX;
      drag.previousAt = event.timeStamp;
    }
    paint(drag.stage, dx, drag.stage.offsetWidth);
  });

  function end(event: PointerEvent, cancelled: boolean) {
    const drag = gesture;
    if (!drag || event.pointerId !== drag.id) return;
    gesture = undefined;
    if (!drag.claimed || !drag.stage.isConnected) return;
    const dx = cancelled ? drag.dx : event.clientX - drag.x;
    if (!cancelled) suppress = { until: performance.now() + 650, x: event.clientX, y: event.clientY };
    const velocity = (event.clientX - drag.previousX) / Math.max(8, event.timeStamp - drag.previousAt);
    void finish(drag.stage, dx, !cancelled && commitsShuffle(dx, drag.stage.offsetWidth, velocity));
  }

  root.addEventListener('pointerup', event => end(event, false));
  root.addEventListener('pointercancel', event => end(event, true));
  root.addEventListener('lostpointercapture', event => {
    // Touch inputs can first capture on a child; transferring to the stage
    // emits lostpointercapture on that child, not on the active stage.
    if (event.target === gesture?.stage) end(event, true);
  });
  root.addEventListener('pointerleave', event => { if (!gesture?.claimed) end(event, true); });
  root.addEventListener('dragstart', event => {
    if ((event.target as Element).closest(stageSelector)) event.preventDefault();
  });
  root.addEventListener('click', event => {
    if (suppress && event.detail && performance.now() < suppress.until &&
      Math.abs(event.clientX - suppress.x) < 24 && Math.abs(event.clientY - suppress.y) < 24) {
      event.preventDefault();
      event.stopImmediatePropagation();
      suppress = undefined;
      return;
    }
    const button = (event.target as Element).closest('[data-card-shuffle-advance]');
    const stage = button?.parentElement?.querySelector<HTMLElement>(stageSelector);
    if (stage && !busy && !gesture) void finish(stage, 1, true);
  }, true);
}
