import { esc } from './dom.js';

/** Reuse full review-card markup. Only the card edges and Close are deck actions. */
export function homeReviewStackMarkup(
  author: string, lead: string, availableCount: number, expandedCards: readonly string[] = [],
  shuffle?: { frontId: string; nextCard: string; previousCard: string; index: number; deckCards?: readonly string[] },
  kind: 'review' | 'status' = 'review',
) {
  const count = Number.isFinite(availableCount) ? Math.max(0, Math.floor(availableCount)) : 0;
  if (!count && !expandedCards.length) return lead;
  const key = esc(author);
  const label = kind === 'status' ? 'status update' : 'review';
  const plural = label + 's';
  const title = kind === 'status' ? 'Status update' : 'Review';
  const edges = count ? `<button type="button" class="ppHomeReviewEdges" data-home-review-stack-open="${key}" aria-expanded="false" aria-label="Show ${count} more ${count === 1 ? label : plural}"><span class="ppHomeReviewEdge" aria-hidden="true"></span>${count > 1 ? '<span class="ppHomeReviewEdge" aria-hidden="true"></span>' : ''}</button>` : '';
  const expanded = expandedCards.length ? `<div class="ppHomeReviewDealt" data-home-review-stack-dealt>${expandedCards.map(card => `<div data-home-review-stack-card>${card}</div>`).join('')}<button type="button" class="plain ppHomeReviewClose" data-home-review-stack-close="${key}" aria-label="Close additional ${plural}">Close</button></div>` : '';
  const previews = shuffle?.deckCards?.map((card, index) => `<template data-cover-card="${index}">${card}</template>`).join('') ?? '';
  const front = shuffle ? `<div class="ppCardShuffleStage" data-card-shuffle="${esc(shuffle.frontId)}"><div data-card-shuffle-front>${lead}</div><template data-card-shuffle-next>${shuffle.nextCard}</template><template data-card-shuffle-previous>${shuffle.previousCard}</template>${previews}</div>` : lead;
  const dots = shuffle?.deckCards ? `<div class="ppCardShuffleDots ppCoverDots" data-cover-dots role="group" aria-label="${title} navigation">${shuffle.deckCards.map((_, index) => `<button type="button" class="plain" data-cover-dot="${index}" ${index === shuffle.index ? 'data-active aria-current="true"' : ''} ${kind === 'review' && index === shuffle.deckCards!.length - 1 ? 'aria-keyshortcuts="ArrowRight"' : ''} aria-label="Show ${label} ${index + 1} of ${shuffle.deckCards!.length}"><span aria-hidden="true"></span></button>`).join('')}</div>` : shuffle ? `<button type="button" class="plain ppCardShuffleDots" data-card-shuffle-advance aria-label="${title} ${shuffle.index + 1} of ${count + 1}. Show next ${label}.">${Array.from({ length: count + 1 }, (_, index) => `<span aria-hidden="true"${index === shuffle.index ? ' data-active' : ''}></span>`).join('')}</button>` : '';
  return `<div class="ppHomeReviewStack" data-home-review-stack="${key}">${front}${expanded || edges}${dots}</div>`;
}

export function homeReviewAppendedMarkup(cards: readonly string[]) {
  return cards.length ? `<div class="ppHomeReviewAppended" data-home-review-appended>${cards.map(card => `<div data-home-review-appended-card>${card}</div>`).join('')}</div>` : '';
}

const closeAnimations = new WeakMap<HTMLElement, Promise<void>>();
const openAnimations = new WeakMap<HTMLElement, Animation[]>();
const ease = 'cubic-bezier(.18,.68,.25,1)';
const deckEase = 'cubic-bezier(.22,.55,.28,1)';
const foldHeightEase = 'cubic-bezier(.48,0,.42,1)';
const opening = { cardMs: 400, staggerMs: 50, settleMs: 10 };
const closing = { cardMs: 320, staggerMs: 32, settleMs: 25, buttonMs: 160 };

function canAnimate(node: HTMLElement) {
  return typeof node.animate === 'function' &&
    !node.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function getDealt(root: HTMLElement) {
  return root.querySelector<HTMLElement>('[data-home-review-stack-dealt]');
}

function children(panel: HTMLElement) {
  return [...panel.querySelectorAll<HTMLElement>('[data-home-review-stack-card]')];
}

function deckOrigin(index: number) {
  return `translate(${index % 2 ? -9 : 9}px, -22px) rotate(${index % 2 ? -1.4 : 1.4}deg)`;
}

export function animateHomeStackOpen(root: HTMLElement) {
  const panel = getDealt(root);
  if (!panel || !canAnimate(panel)) return;
  const height = panel.getBoundingClientRect().height;
  if (!height) return;
  const cards = children(panel);
  const ends = opening.cardMs + opening.settleMs + Math.min(4, Math.max(0, cards.length - 1)) * opening.staggerMs;
  const effects = [panel.animate(
    [{ height: '0px', overflow: 'hidden' }, { height: `${height}px`, overflow: 'hidden' }],
    { duration: ends, easing: deckEase },
  )];
  cards.forEach((card, i) => effects.push(card.animate(
    [{ opacity: 0, transform: deckOrigin(i) }, { opacity: 1, transform: 'none' }],
    { duration: opening.cardMs, delay: Math.min(i, 4) * opening.staggerMs, easing: deckEase, fill: 'backwards' },
  )));
  openAnimations.set(panel, effects);
}

export function animateHomeStackClose(root: HTMLElement): Promise<void> {
  const panel = getDealt(root);
  if (!panel || !canAnimate(panel)) return Promise.resolve();
  const alreadyClosing = closeAnimations.get(panel);
  if (alreadyClosing) return alreadyClosing;

  // If someone closes mid-deal, use its current visible size rather than restarting it.
  const height = panel.getBoundingClientRect().height;
  const cards = children(panel);
  const closeButton = panel.querySelector<HTMLElement>('[data-home-review-stack-close]');
  const getStyle = (node: HTMLElement) => node.ownerDocument.defaultView!.getComputedStyle(node);
  const frames = cards.map(card => {
    const style = getStyle(card);
    return { opacity: style.opacity, transform: style.transform };
  });
  openAnimations.get(panel)?.forEach(effect => effect.cancel());

  const effects = cards.map((card, i) => card.animate(
    [frames[i], { opacity: 0, transform: deckOrigin(i) }],
    { duration: closing.cardMs, delay: Math.min(cards.length - 1 - i, 4) * closing.staggerMs, fill: 'forwards', easing: deckEase },
  ));
  if (closeButton) effects.push(closeButton.animate([{ opacity: 1 }, { opacity: 0 }], { duration: closing.buttonMs, fill: 'forwards' }));
  effects.push(panel.animate(
    [{ height: `${height}px`, overflow: 'hidden' }, { height: '0px', overflow: 'hidden' }],
    { duration: closing.cardMs + closing.settleMs + Math.min(4, Math.max(0, cards.length - 1)) * closing.staggerMs, fill: 'forwards', easing: foldHeightEase },
  ));
  const finished = Promise.allSettled(effects.map(effect => effect.finished)).then(() => undefined);
  closeAnimations.set(panel, finished);
  return finished;
}

export function animateHomeReviewAppended(root: HTMLElement, count?: number) {
  if (!canAnimate(root)) return;
  const rows = [...root.querySelectorAll<HTMLElement>('[data-home-review-appended-card]')];
  const limit = count === undefined ? rows.length : Math.max(0, Math.floor(count));
  if (!limit) return;
  rows.slice(-limit).forEach((card, i) => card.animate(
    [{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }],
    { duration: 190, delay: Math.min(i, 5) * 22, fill: 'backwards', easing: ease },
  ));
}
