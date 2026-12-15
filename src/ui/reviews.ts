import { correctedReviewDisplayGameId } from '../domain/game-reviews.js';
import { categoryIcons } from '../domain/popular-sort.js';
import type { Game, Rating, SavedReview } from '../domain/models.js';
import { hslRGB } from '../domain/color.js';
import type { ReviewDraft } from '../domain/models.js';
import {
  activeKeys,
  balanced,
  bonus,
  calc,
  calculatedScore,
  colors,
  descriptions,
  displayEarned,
  displayGroups,
  displayMax,
  groups,
  labels,
  name,
  normalize,
  num,
  personalAdjustment,
  score,
  tier,
  val as reviewRating,
} from '../domain/scoring.js';
import { catalog, catalogCanonicalId, gameKey } from '../services/catalog.js';
import { enteredPlayHours, maxPlayHours } from '../domain/playtime.js';
import { commitReviewPlayHours, reviewHoursValue, setReviewPlayHours, suggestedReviewPlayHours } from '../domain/review-playtime.js';
import { pp64events } from './profile.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { readPref, writePref } from '../services/preferences.js';
import { navigation } from '../state/navigation.js';
import { combined, reviewLibrary } from '../state/review-library.js';
import {
  blank,
  detailView,
  groupReady,
  key,
  openDetail,
  reviewSession,
  set,
  visitGroup,
} from '../state/review-session.js';
import { cleanRich, esc, pp644date, root, v61dialog } from './dom.js';
import { pp679History } from './feed.js';
import { ico, pp633Icon, pp633Star, ppIcon, ppMissingKeys } from './icons.js';
import { journalState, pp64entries } from './journal.js';
import { savedFavorites } from '../services/preferences.js';
import { favoriteId } from '../domain/favorites.js';
import { prioritySliders, priorityWheel } from './settings.js';
import { navigateBrowserBack, ppMissing, render, replaceBrowserOverlayOnNextRoute, sectionPage } from './shell.js';
import { tierLists, v624name, v624transition, v6newDraft } from './tier-lists.js';
import { protectedReviewContent, spoilerReviewKey, spoilerWasRevealed } from './spoilers.js';
import { bindPlatformSelector, platformContextLabel, platformSelector } from './platform-selector.js';
import { suggestedPlayPlatform } from '../services/play-platform-preferences.js';

interface ReviewView {
  displayed: number | null;
  previousPrimaryIndex: number | null;
  reviewScroll: number;
}

export const reviewView: ReviewView = { displayed: null, previousPrimaryIndex: null, reviewScroll: 0 };

function val(key: string, review: ReviewDraft = reviewSession.d) {
  return reviewRating(key, review);
}

let frame = 0;

export const fmt = (x: unknown) => (num(x) ? String(Math.round(x)) : '·');

export function track(v: number, c: string, h = 14) {
  return `<div class="track" style="height:${h}px"><div class="fill" style="width:${Math.max(0, Math.min(100, v))}%;background:${c}"></div></div>`;
}

let compactState = false;

const subCompact = false;

export function bars(anim = '') {
  let s = calc(reviewSession.d),
    html = reviewSession.d.deep
      ? ''
      : `<div class="eyebrow">OVERALL EXPERIENCE</div>${track(reviewSession.stage === 'overall' ? 0 : (reviewSession.d.overall ?? 0) * 20, '#7662bd')}`;
  if (reviewSession.d.deep) {
    html += `<div class="bars primaryProgress">${reviewSession.stage === 'group' ? `<div class="activeCategoryOutline" aria-hidden="true" style="--active-index:${reviewView.previousPrimaryIndex ?? reviewSession.g}"></div>` : ''}${groups
      .map((q, i) => {
        let z = s.groups[i];
        return `<button type="button" data-primaryjump="${i}" class="cell primaryJump ${anim === 'main' ? 'reveal' : ''}" ${reviewSession.stage === 'group' && i === reviewSession.g ? 'aria-current="step"' : ''} style="animation-delay:${i * 65}ms"><div class="muted">${q.name}</div><strong class="expandedPoints">${z.known ? Math.round(z.earned) : '·'} / ${displayMax(reviewSession.d)[i]}</strong><strong class="compactPoints" data-earned="${Math.round(z.earned)}">${Math.round(z.earned)}</strong>${track((z.rate ?? 0) * 20, q.color)}</button>`;
      })
      .join('')}</div>`;
  }
  return html;
}

export const btn = (a: string, t: string, cl = 'plain', disabled = false) =>
  `<button ${reviewSession.stage === 'group' && reviewSession.g < 2 && t.startsWith('Continue to ') ? `style="background:${groups[reviewSession.g + 1].color};color:white"` : ''} class="${cl}" data-a="${a}" ${disabled ? 'disabled' : ''}>${t}</button>`;

export function rating(k: string) {
  let v = val(k),
    b = reviewSession.d.awards[k] || 0;
  if (k === 'o') {
    let n = num(v) ? Math.round(v * 20) : 50;
    return `<p class="description">${descriptions[name(k)]}</p><div class="quickvalue" id="quickvalue">${num(v) ? n : 'Choose a score'}</div><input id="quickslider" aria-label="Overall score" type="range" min="0" max="100" step="1" value="${n}" style="background:linear-gradient(to right,hsl(${n * 1.2},70%,45%) ${n}%,#8884 ${n}%)"><div class="row muted"><span>0</span><span>100</span></div><div class="points" id="points"></div>`;
  }
  return `<p class="description">${descriptions[name(k)]}</p><div class="ratingDescription">${num(v) ? labels[v] : v === 'NA' ? 'Excluded from score' : 'Select your rating'}</div><div class="ratings">${colors.map((c, i) => `<button class="rating ${v === i ? 'selected' : ''}" data-r="${i}" style="background:${c};color:${i === 3 || i === 4 ? '#161616' : 'white'}">${i}</button>`).join('')}</div>${k !== 'o' ? btn('na', v === 'NA' ? '✓ Not relevant / No opinion' : 'Not relevant / No opinion', v === 'NA' ? 'plain excluded' : 'plain') : ''}<div class="points" id="points"></div>`;
}

export function reviewWeightsButton() {
  return `<button type="button" class="tag reviewWeightControl" data-a="weights" data-review-weights aria-label="Adjust weights for this review">${pp633Icon('balance-scale')}<span>Weights</span></button>`;
}

export function weights() {
  return `<div class="panel reveal"><h2 class="reviewWeightHeading">${pp633Icon('balance-scale')} Review Weights</h2><p>Adjust the sliders to prioritize what matters most to you. The higher priority a category has, the more influence it has on your overall score.</p><p class="muted">Applies to this review only.</p><div id="reviewPriorityWheel">${priorityWheel(reviewSession.d.weights)}</div>${prioritySliders(reviewSession.d.weights, 'w')}<p class="muted">Excluded ratings redistribute their points across all applicable parts of the review.</p>${btn('resetweights', 'Use profile preferences')}${btn('weights', 'Done', 'primary')}</div>`;
}

export function rankPreview() {
  if (score(reviewSession.d) === null)
    return '<p class="muted">Choose a rating to preview your personal ranking.</p>';
  let a = combined([...reviewLibrary.library.filter((x) => x.id !== reviewSession.d.id), reviewSession.d]),
    i = a.findIndex((x) => x.id === gameKey(reviewSession.d));
  return `<div class="ranking"><div class="row"><strong>Personal ranking</strong><strong>#${i + 1} of ${a.length}</strong></div>${a
    .slice(Math.max(0, i - 1), i + 2)
    .map(
      (x) =>
        `<div class="row rankrow ${x.id === gameKey(reviewSession.d) ? 'current' : ''}"><span>${a.indexOf(x) + 1}. ${gameTitle(x.id, x.name || 'Current game')}</span><strong>${fmt(x.score)}</strong></div>`,
    )
    .join('')}</div>`;
}

export function written(x: Pick<ReviewDraft, 'richNote'> & { note?: string }) {
  return x.richNote ? cleanRich(x.richNote) : esc(x.note || '');
}

export function publishedWritten(x: { id?: string; authorId?: string; postId?: string; containsSpoilers?: boolean; richNote?: string; note?: string }) {
  return protectedReviewContent(spoilerReviewKey(x), x.containsSpoilers === true, written(x));
}

export function journalView() {
  return `<div class="journalPanel"><h3>Play Journal</h3>${pp64entries(gameKey(reviewSession.d))}<button data-64="journalnew" data-id="${esc(gameKey(reviewSession.d))}">＋ New Journal Entry</button></div>`;
}

export function writing() {
  return `<div class="panel writingPanel enter">${reviewBack()}<div class="eyebrow">WRITTEN REVIEW · OPTIONAL</div><h2>${esc(reviewSession.d.name)}</h2><div class="writingTools">${[
    ['bold', 'B'],
    ['italic', '<i>I</i>'],
    ['underline', '<u>U</u>'],
    ['insertUnorderedList', ppIcon('list')],
    ['createLink', ppIcon('link')],
    ['undo', ppIcon('undo')],
    ['redo', ppIcon('redo')],
  ]
    .map(([c, l]) => `<button class="tag" data-format="${c}" aria-label="${c}">${l}</button>`)
    .join(
      '',
    )}<button class="tag ppBook" data-a="journal" aria-label="Play Journal" aria-expanded="${journalState.journalOpen}">${ppIcon('book')}</button></div><div id="journalHost">${journalState.journalOpen ? journalView() : ''}</div><div id="richEditor" class="richEditor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Written review">${written(reviewSession.d)}</div><div class="spoilerSetting"><span class="spoilerSettingText"><strong>🤫 Contains spoilers</strong><small>Hide your written review until revealed.</small></span><button type="button" class="spoilerToggle ${reviewSession.d.containsSpoilers === true ? 'on' : ''}" data-review-spoiler role="switch" aria-checked="${reviewSession.d.containsSpoilers === true}" aria-label="Contains spoilers"><span></span></button></div><div data-review-platform-host>${platformSelector(gameKey(reviewSession.d), reviewSession.d.platform, 'Played on...')}</div>${reviewHoursField()}${btn('submitreview', 'Submit Review', 'primary')}${btn('draft', 'Save Draft')}${btn('discarddraft', 'Discard draft')}</div>`;
}

// A deliberate re-entry of the same number is an input action, not a default.
const hoursTouched = new WeakSet<ReviewDraft>();

function reviewHoursField() {
  const draft = reviewSession.d;
  const existing = !!reviewLibrary.library.find(review => review.id === draft.id);
  const suggested = !existing && draft.reportedHoursAt === undefined && draft.reportedHours === undefined
    ? suggestedReviewPlayHours(draft, reviewLibrary.library, pp64events(), catalogCanonicalId) : undefined;
  const value = reviewHoursValue(draft, existing, suggested);
  return `<label class="ppPlayHours">Hours Played (Optional)<input data-review-hours type="text" inputmode="decimal" maxlength="6" value="${esc(value)}" aria-describedby="reviewHoursVisibility"></label><small id="reviewHoursVisibility" class="muted">${existing && !draft.postedReviewHoursTenths ? 'Newly entered hours follow your review’s visibility.' : 'Hours follow your review’s visibility.'}</small>`;
}

export function readReviewHoursForSubmission() {
  const input = root.querySelector<HTMLInputElement>('[data-review-hours]');
  if (!input) return false;
  const result = enteredPlayHours(input.value);
  input.setCustomValidity(result.valid ? '' : `Enter up to ${maxPlayHours} hours with at most one decimal place, or leave it blank.`);
  if (!input.reportValidity() || !result.valid) return false;
  const previous = reviewLibrary.library.find(review => review.id === reviewSession.d.id);
  commitReviewPlayHours(reviewSession.d, result.hours, previous, Date.now(), hoursTouched.has(reviewSession.d));
  return true;
}

export function saveDraft() {
  if (reviewSession.stage === 'summary' || reviewSession.stage === 'select' || !reviewSession.d.name) return;
  writePref('playprint.draft.v1', { d: reviewSession.d, stage: reviewSession.stage, g: reviewSession.g });
}

export function tracker() {
  return `<div class="bonusTracker" aria-label="${bonus(reviewSession.d)} of ${!reviewSession.d.deep && reviewSession.d.ppNewFlow ? 2 : Math.min(2, activeKeys(reviewSession.d).filter((k) => val(k) === 5).length)} bonus points used">Bonus Points<div>${Array.from(
    {
      length:
        !reviewSession.d.deep && reviewSession.d.ppNewFlow
          ? 2
          : Math.min(2, activeKeys(reviewSession.d).filter((k) => val(k) === 5).length),
    },
    (_, i) => i,
  )
    .map(
      (i) =>
        `<span data-star-slot="${i}" class="${i < bonus(reviewSession.d) ? 'used' : ''}">${i < bonus(reviewSession.d) ? '★' : '☆'}</span>`,
    )
    .join('')}</div></div>`;
}

export function flyStar(rect: DOMRect) {
  let t = root.querySelector<HTMLElement>(`[data-star-slot="${bonus(reviewSession.d) - 1}"]`);
  if (!t || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let r = t.getBoundingClientRect(),
    e = document.createElement('span');
  e.className = 'flyStar';
  e.textContent = '★';
  e.style.left = rect.left + rect.width / 2 + 'px';
  e.style.top = rect.top + rect.height / 2 + 'px';
  document.body.append(e);
  let er = e.getBoundingClientRect();
  e.style.left = rect.left + rect.width / 2 - er.width / 2 + 'px';
  e.style.top = rect.top + rect.height / 2 - er.height / 2 + 'px';
  t.textContent = '☆';
  t.classList.remove('used');
  let a = e.animate(
    [
      { transform: 'translate(0,0) scale(1.2)' },
      {
        transform: `translate(${r.left + r.width / 2 - rect.left - rect.width / 2}px,${r.top + r.height / 2 - rect.top - rect.height / 2}px) scale(.8)`,
      },
    ],
    { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)' },
  );
  a.onfinish = () => {
    e.remove();
    if (t.isConnected) {
      t.textContent = '★';
      t.classList.add('used', 'landing');
    }
  };
}

export function reviewRing(x: ReviewDraft, publicPoints: number[] | null = null, publicScore?: { calculated: number; adjustment: number; final: number }) {
  const z = publicPoints ? publicPoints.map((earned) => ({ earned })) : displayGroups(x);
  const shown = publicPoints ? balanced(publicPoints) : displayEarned(x);
  const calculated = publicScore?.calculated ?? Math.round(calculatedScore(x) ?? 0);
  const adjustment = publicScore?.adjustment ?? personalAdjustment(x);
  const final = publicScore?.final ?? Math.max(0, Math.min(100, Math.round(score(x) ?? calculated)));
  const total = z.reduce((a, v) => a + v.earned, 0);
  let offset = 0;
  const chartBase = Math.min(100, calculated);
  const categories = z.map(v => total ? v.earned * chartBase / total : 0)
    .map(v => adjustment < 0 ? v * final / Math.max(1, chartBase) : v);
  const slices = categories.map((earned, i) => {
    const len = Math.min(270.18, Math.max(0, earned / 100 * 270.18));
    const start = offset;
    offset += len;
    return `<circle cx="60" cy="60" r="43" fill="none" stroke="${groups[i].color}" stroke-width="24" stroke-dasharray="${len} ${270.18 - len}" stroke-dashoffset="${-start}" transform="rotate(-90 60 60)"/>`;
  }).join('');
  const visibleAdjustment = adjustment > 0 ? Math.max(0, final - chartBase) : 0;
  const adjustmentLen = Math.min(270.18, Math.max(0, visibleAdjustment / 100 * 270.18));
  const adjustmentArc = adjustment > 0 ? `<circle cx="60" cy="60" r="43" fill="none" stroke="#d6a72b" stroke-width="24" stroke-dasharray="${adjustmentLen} ${270.18 - adjustmentLen}" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"/>` : '';
  return `<div class="finalchart"><svg viewBox="0 0 120 120" role="img" aria-label="Calculated score ${calculated} percent, Personal Adjustment ${adjustment >= 0 ? '+' : '−'}${Math.abs(adjustment)} points, final score ${final} percent"><circle cx="60" cy="60" r="43" fill="none" stroke="#858585" stroke-width="24"/>${slices}${adjustmentArc}</svg><div class="ppRingCenter"><strong>${final}%</strong><small>Final score</small></div><div class="ppRingLegend"><small>Calculated ${calculated}%</small>${groups.map((q, i) => `<div class="row"><span style="color:${q.color}">${q.name}</span><strong>${shown[i]}</strong></div>`).join('')}<small class="ringBonus">${adjustment ? `Personal Adjustment ${adjustment > 0 ? '+' : '−'}${Math.abs(adjustment)}` : bonus(x) ? `Bonus +${bonus(x)}` : 'No adjustment'}</small></div></div>`;
}

export function summary() {
  let value = score(reviewSession.d),
    chart = reviewRing(reviewSession.d);
  return `<div class="panel finalscreen enter"><div class="eyebrow">REVIEW COMPLETE</div><h2>${esc(reviewSession.d.name || 'Your game')}</h2><div class="finalhero"><div class="score" id="finalscore">${fmt(value)}</div><strong class="finaltier" style="color:${tier(value) === 'S' ? '#d6a72b' : 'inherit'}">${tier(value)} Tier</strong>${Array.from({ length: 24 }, (_, i) => `<i class="confetti" style="left:${(i * 37) % 96}%;background:${['#d6a72b', '#3478bb', '#268b78', '#7662bd'][i % 4]};animation-delay:${i * 19}ms;transform:rotate(${i * 31}deg)"></i>`).join('')}</div>${chart}<div class="pp633shareRow"><button class="pp631share pp633share" data-pp633share>Share</button></div>${btn('donefinal', 'Done', 'primary')}${btn('editreview', 'Edit review')}${reviewSession.d.deep ? groups.map((q, i) => `<button class="tag" data-edit="${i}">Edit ${q.name}</button>`).join('') : ''}</div>`;
}

export function scoreConfirmation() {
  const value = Math.round(calculatedScore(reviewSession.d) ?? 0);
  return `<section class="panel ppPersonalScore enter"><div class="eyebrow">YOUR CALCULATED SCORE</div><h2>${esc(reviewSession.d.name)}</h2><output class="ppPersonalCalculated">${value}%</output><p>Based on your individual category ratings, weights and bonuses.</p><div class="ppPersonalActions">${btn('acceptscore', 'Accept Score', 'primary')}${btn('adjustscore', 'Adjust My Score', 'primary')}</div></section>`;
}

export function scoreAdjustment() {
  const calculated = Math.round(calculatedScore(reviewSession.d) ?? 0);
  const adjustment = typeof reviewSession.d.personalAdjustment === 'number' ? reviewSession.d.personalAdjustment : 0;
  const final = Math.max(0, Math.min(100, calculated + adjustment));
  const neutral = Math.min(final, calculated), deltaStart = Math.min(final, calculated), deltaWidth = Math.abs(final - calculated);
  return `<section class="panel ppPersonalScore enter"><button class="reviewBack ppPersonalBack" data-a="reviewback" aria-label="Back to calculated score" title="Back to calculated score">${ico('Back')}</button><div class="eyebrow ppGoldText">PERSONAL ADJUSTMENT</div><h2>${esc(reviewSession.d.name)}</h2><output class="ppPersonalFinal" id="personalFinal">${final}% <small class="${adjustment > 0 ? 'positive' : adjustment < 0 ? 'negative' : ''}" id="personalDelta">${adjustment > 0 ? '+' : ''}${adjustment}</small></output><p>Calculated score: <strong id="personalCalculated">${calculated}%</strong></p><label class="ppPersonalSliderLabel" for="personalSlider">Choose your final score</label><div class="ppPersonalSlider"><div class="ppPersonalTrack" aria-hidden="true"><span class="ppPersonalNeutral" id="personalNeutral" style="width:${neutral}%"></span><span class="ppPersonalDelta ${adjustment > 0 ? 'positive' : adjustment < 0 ? 'negative' : ''}" id="personalSegment" style="left:${deltaStart}%;width:${deltaWidth}%"></span><i id="personalMarker" style="left:${calculated}%"></i></div><input id="personalSlider" type="range" min="0" max="100" step="1" value="${final}" aria-label="Personal adjustment final score"></div><p class="muted">Give the game the score you feel it deserves. Your individual category ratings will remain unchanged.</p><div class="ppPersonalActions"><button class="plain" data-a="resetadjust">Reset to Calculated Score</button>${btn('confirmadjust', 'Finish Review', 'primary')}</div></section>`;
}

export function scoreCalculation() {
  return `<section class="panel ppPersonalScore ppCalculating enter" role="status"><div class="eyebrow">PLAYPRINT</div><h2>Calculating your score.</h2><div class="ppScoreCube" aria-hidden="true">${Array.from({length: 8}, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div></section>`;
}

export function ringReveal() {
  let el = root.querySelector<SVGSVGElement>('.finalchart svg');
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let t0 = performance.now() + 350;
  function tick(t: number) {
    if (!el!.isConnected) return;
    let f = Math.max(0, Math.min(1, (t - t0) / 1000)),
      a = 360 * (f * f * (3 - 2 * f));
    el!.style.maskImage = `conic-gradient(black ${a}deg,transparent ${a}deg)`;
    if (f < 1) requestAnimationFrame(tick);
    else el!.style.maskImage = 'none';
  }
  requestAnimationFrame(tick);
}

export function finalCount() {
  ringReveal();
  let el = root.querySelector<HTMLElement>('#finalscore'),
    target = score(reviewSession.d);
  if (!el || target === null || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let start = performance.now();
  function tick(t: number) {
    if (!el!.isConnected) return;
    let f = Math.min(1, (t - start) / 850);
    el!.textContent = fmt(target! * (1 - (1 - f) ** 3));
    if (f < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

export const expandedReviews = new Set<string>();

const reviewShareRegistry = new Map<string, ReviewDraft>();

export function getReviewForSharing(id: string) { return reviewShareRegistry.get(id); }
export function registerReviewForSharing(id: string, review: ReviewDraft) {
  if (id) reviewShareRegistry.set(id, structuredClone({ ...review, id }));
}


function pp632History(x: SavedReview) {
  return reviewLibrary.library.filter((r) => gameKey(r) === gameKey(x)).sort((a, b) => a.saved - b.saved);
}

export function pp632Discarded() {
  let q = v61dialog(
    '<h3>Draft deleted!</h3><p>Would you like to start from scratch or return to your tier lists?</p><button data-start>Start from Scratch</button><button data-cancel>Return to Tier Lists</button>',
  );
  q.querySelector<HTMLElement>('[data-start]')!.onclick = () => {
    q.close();
    tierLists.v6draft = v6newDraft();
    tierLists.v6tab = 'custom';
    tierLists.v61editing = false;
    v624transition();
    v624name();
  };
  q.querySelector<HTMLElement>('[data-cancel]')!.onclick = () => q.close();
}

function reviewPlatformText(review: Pick<ReviewDraft, 'platform'>) {
  return platformContextLabel(review.platform) || '';
}

export function savedReviewPage() {
  let x = reviewLibrary.library.find((r) => r.id === navigation.selectedReview);
  if (!x) return sectionPage('Reviews', lib());
  const displayGameId = correctedReviewDisplayGameId(x) ?? gameKey(x);
  let h = pp632History(x),
    i = h.indexOf(x),
    points = h.map((r, j) => [35 + (j * 260) / Math.max(1, h.length - 1), 110 - (score(r)! * 100) / 102]);
  return `<div class="profileview profileScreen pp632review"><div class="sectionhead"><button class="profileback" data-reviewback aria-label="Back to reviews">${ico('Back')}</button><div class="pp632hero"><div><h2><button type="button" class="review-game-title" data-656game="${esc(displayGameId)}" data-name="${esc(x.name)}">${gameTitle(displayGameId, x.name, true)}</button></h2></div><strong id="historyScore" class="pp632score" style="${scoreStyle(h.reduce((a, r) => a + score(r)!, 0) / h.length)}">${fmt(h.reduce((a, r) => a + score(r)!, 0) / h.length)}${h.length > 1 ? '<small>Average</small>' : ''}</strong><button type="button" class="detailCover review-game-cover" data-656game="${esc(displayGameId)}" data-name="${esc(x.name)}" aria-label="View game details for ${esc(x.name)}">${pp654Cover(displayGameId, x.name)}</button></div></div><button class="plain pp633written" data-writtenlist>${pp633Icon('book')} Your Reviews</button>${h.length > 1 ? `<div class="pp632sticky"><div class="pp632nav"><button data-pp632step="-1" aria-label="Older review" ${i === 0 ? 'disabled' : ''}>‹</button><div><strong id="pp632number">Review ${i + 1} of ${h.length}</strong><small id="pp632navdate">${pp644date(x.saved)}</small></div><strong id="pp632navscore" style="${scoreStyle(score(x))}">${fmt(score(x))}</strong><button data-pp632step="1" aria-label="Newer review" ${i === h.length - 1 ? 'disabled' : ''}>›</button></div></div><div class="pp632graph"><div class="row"><strong>Score over time</strong><small>Average ${fmt(h.reduce((a, r) => a + score(r)!, 0) / h.length)}</small></div><svg id="historyGraph" viewBox="0 0 320 135" role="img" aria-label="Review history">${[0, 50, 102].map((n) => `<text x="0" y="${114 - (n * 100) / 102}" fill="currentColor" font-size="10">${n}</text><path d="M30 ${110 - (n * 100) / 102}H305" stroke="currentColor" opacity=".15"/>`).join('')}<polyline points="${points.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#3478bb" stroke-width="2"/><line id="pp632line" x1="${points[i][0]}" x2="${points[i][0]}" y1="5" y2="120" stroke="var(--themeAccent)" stroke-dasharray="4 4"/>${points.map((p, j) => `<circle cx="${p[0]}" cy="${p[1]}" r="5" data-history-point="${j}" tabindex="0" role="button" aria-label="Review ${j + 1}" fill="#3478bb"/>`).join('')}<circle id="historyMarker" cx="${points[i][0]}" cy="${points[i][1]}" r="8" fill="none" stroke="currentColor" stroke-width="2.5"/></svg></div>` : `<small class="muted">${pp644date(x.saved)}</small>`}<div id="pp632body"><small class="muted" data-review-platform-context${reviewPlatformText(x) ? '' : ' hidden'}>${esc(reviewPlatformText(x))}</small><div id="historySocial">${pp679History(x, true)}</div><div id="historyDetails">${reviewDetails(x)}</div></div></div>`;
}

export function scoreStyle(n: unknown) {
  if (!num(n)) return '';
  let h = Math.max(0, Math.min(100, n)) * 1.35;
  let rgb = hslRGB(h, 70, n < 20 ? 32 : 48);
  let l = rgb
    .map((v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    })
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  return `background:rgb(${rgb.join(',')});color:${l > 0.179 ? '#000' : '#fff'}`;
}

export function reviewDetails(x: ReviewDraft, publicData: { points: (number | null)[]; weights?: number[]; bonus?: number; calculatedScore?: number; personalAdjustment?: number; finalScore?: number } | null = null) {
  if (x.id) registerReviewForSharing(x.id, x);
  let earned = publicData ? publicData.points : displayEarned(x),
    weights = x.deep ? (publicData ? publicData.weights : displayMax(x)) : undefined,
    bonusPoints = publicData ? publicData.bonus : bonus(x);
  const calculated = publicData?.calculatedScore ?? calculatedScore(x) ?? 0;
  const adjustment = publicData?.personalAdjustment ?? personalAdjustment(x);
  const final = publicData?.finalScore ?? score(x) ?? calculated;
  const breakdownId = `pp632-breakdown-${esc(x.id || 'shared')}`;
  return `<div class="reviewdetails pp632details"><button type="button" class="pp632breakdownToggle" data-pp632-breakdown aria-expanded="false" aria-controls="${breakdownId}"><span>Category Breakdown</span><svg class="pp632breakdownChevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div id="${breakdownId}" class="pp632breakdownPanel" inert><div class="pp632breakdownInner">${!x.deep ? `<div class="pp632overall">Overall Score <strong class="pp632score" style="${scoreStyle(final)}">${fmt(final)}</strong></div>` : ''}<div class="pp632columns">${groups
    .map((q, i) => {
      let direct = x.deep && !x.expanded[i],
        muted = !x.deep,
        star = x.deep && x.awards['g' + i] && x.direct[i] === 5 && !x.expanded[i];
      return `<div class="pp632column ${muted ? 'pp632muted' : ''}" style="--group:${q.color}"><div class="pp632grouphead"><strong>${q.name}</strong><div class="pp632points ${star ? 'pp632star' : ''}">${star ? pp633Star(earned[i]!) : muted ? '·' : fmt(earned[i])}</div><div class="categoryScoreLabels"><small>Points earned</small>${weights ? `<small>${fmt(weights[i])}% weight</small>` : ''}</div></div>${q.items
        .map((name, j) => {
          let r = x.details[i][j],
            actual = x.deep && x.expanded[i] && num(r),
            award = actual && r === 5 && x.awards['d' + i + ':' + j];
          return `<div class="pp632item"><span class="pp632itemicon" style="color:${actual ? q.color : '#888'}">${pp633Icon(categoryIcons[i][j])}</span><small>${esc(name)}</small><span class="pp632rating ${award ? 'pp632gold' : ''}" style="${actual && !award ? scoreStyle((r as number) * 20) : ''}">${award ? awarded(x, 'd' + i + ':' + j, r) : actual ? fmt(r) : muted ? '·' : direct && num(x.direct[i]) ? publicData ? Number(x.direct[i]).toFixed(1) : (earned[i]! / 6).toFixed(1) : r === 'NA' || (direct && x.direct[i] === 'NA') ? 'N/A' : '·'}</span></div>`;
        })
        .join('')}</div>`;
    })
    .join(
      '',
    )}</div>${bonusPoints ? `<p class="muted">Bonus +${fmt(bonusPoints)}</p>` : ''}<div class="ppAdjustmentBreakdown"><span>Calculated score</span><strong>${fmt(calculated)}</strong><span>Personal Adjustment</span><strong class="${adjustment > 0 ? 'positive' : adjustment < 0 ? 'negative' : ''}">${adjustment > 0 ? '+' : adjustment < 0 ? '−' : ''}${fmt(Math.abs(adjustment))}</strong><span>Final score</span><strong>${fmt(final)}</strong></div></div></div>${x.id ? `<div class="reviewactions">${publicData ? '' : `<button data-open="${esc(x.id)}" class="tag">${ico('Reviews')} Edit</button><button data-delete="${esc(x.id)}" class="tag">${ico('Trash')} Delete</button>`}<button data-pp633share-review="${esc(x.id)}" class="pp631share">Share</button></div>` : ''}</div>`;
}

export function lib() {
  const favorites = savedFavorites().map(favoriteId);
  let a = [...reviewLibrary.library].sort((x, y) =>
    reviewLibrary.sort === 'name'
      ? x.name.localeCompare(y.name)
      : reviewLibrary.sort === 'recent'
        ? y.saved - x.saved
        : reviewLibrary.sort === 'oldest'
          ? x.saved - y.saved
          : reviewLibrary.sort === 'low'
            ? score(x)! - score(y)!
            : score(y)! - score(x)!,
  );
  return `<div class="row reviewtoolbar"><span class="muted">${a.length} saved reviews</span><span class="sortcompact"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 12h11M4 18h6"/></svg><select id="sort" aria-label="Sort reviews">${[
    ['recent', 'Newest first'],
    ['oldest', 'Oldest first'],
    ['score', 'Highest rated'],
    ['low', 'Lowest rated'],
    ['name', 'Alphabetical'],
  ]
    .map(([v, t]) => `<option value="${v}" ${reviewLibrary.sort === v ? 'selected' : ''}>${t}</option>`)
    .join(
      '',
    )}</select></span></div>${a.map((x, i) => `<article class="reviewentry"><button class="reviewrow" data-expandreview="${esc(x.id)}" aria-label="Open review">${reviewLibrary.sort === 'score' || reviewLibrary.sort === 'low' ? `<span class="reviewRank">${i + 1}</span>` : ''}<span class="reviewcover">${pp654Cover(correctedReviewDisplayGameId(x) ?? gameKey(x), x.name)}</span><span class="reviewtitle"><strong>${gameTitle(correctedReviewDisplayGameId(x) ?? gameKey(x), x.name)} ${favorites.some((f) => f.toLowerCase() === x.name.toLowerCase()) ? '<span style="color:#d85b78">♥</span>' : ''}</strong><small>${pp644date(x.saved)}</small></span><span class="reviewscore"><span class="scoretile" style="${scoreStyle(score(x))}">${fmt(score(x))}</span></span><strong class="tierletter" style="color:${{ S: '#d6a72b', A: '#58a64c', B: '#b19a29', C: '#d28a38', D: '#d05c43', F: '#c84242', 'N/A': 'inherit' }[tier(score(x))] || 'inherit'}">${tier(score(x))}</strong><span>›</span></button>${pp679History(x)}${expandedReviews.has(x.id) ? `<div class="written">${publishedWritten(x)}</div>${reviewDetails(x)}` : ''}</article>`).join('') || '<p class="muted">No reviews yet.</p>'}${btn('new', 'Review a game', 'primary')}</div>`;
}

export function pointLabels() {
  let el = root.querySelector<HTMLElement>('#points');
  if (!el) return;
  if (reviewSession.stage === 'overall') {
    el.remove();
    return;
  }
  let z = calc(reviewSession.d).groups[reviewSession.g],
    max = detailView()
      ? (z.parts.find((x) => x.j === reviewSession.d.cursor[reviewSession.g])?.max ?? 0)
      : z.max;
  el.textContent = val(key()) === 'NA' ? 'Points redistributed. No penalty.' : `Worth ${fmt(max)} points`;
}

export function animate(target: number | null) {
  cancelAnimationFrame(frame);
  if (target === null) {
    reviewView.displayed = null;
    let el = root.querySelector<HTMLElement>('#score');
    if (el) el.textContent = '·';
    return;
  }
  let start = reviewView.displayed ?? 0,
    t0 = performance.now(),
    duration = Math.min(650, Math.max(45, Math.abs(target - start) * 7));
  function tick(t: number) {
    let f = Math.min(1, (t - t0) / duration);
    reviewView.displayed = start + (target! - start) * (1 - (1 - f) ** 2);
    let el = root.querySelector<HTMLElement>('#score');
    if (el) el.textContent = fmt(reviewView.displayed);
    if (f < 1) frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}

export function sync(anim = '') {
  cancelAnimationFrame(frame);
  reviewView.displayed = score(reviewSession.d);
  render(anim);
}

function particles(
  rect: DOMRect | undefined,
  n: number | undefined,
  c: string | undefined,
  star: boolean | undefined,
) {
  let target = root.querySelector<HTMLElement>('#score');
  if (!target || !n) return;
  let t = target.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    let el = document.createElement('span'),
      a = (i / n) * Math.PI * 2;
    el.className = star ? 'particle bonusParticle' : 'particle';
    el.textContent = star ? '★' : '●';
    el.style.color = c!;
    el.style.left = rect!.left + rect!.width / 2 + 'px';
    el.style.top = rect!.top + rect!.height / 2 + 'px';
    el.style.setProperty('--bx', Math.cos(a) * (star ? 48 : 42) + 'px');
    el.style.setProperty('--by', Math.sin(a) * (star ? 48 : 42) + 'px');
    el.style.setProperty('--dx', t.left + t.width / 2 - rect!.left - rect!.width / 2 + 'px');
    el.style.setProperty('--dy', t.top + t.height / 2 - rect!.top - rect!.height / 2 + 'px');
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }
}

export function update(rect?: DOMRect, n?: number, c?: string, star?: boolean) {
  let prev = [...root.querySelectorAll<HTMLElement>('.namedbubble')].map((e) => e.className);
  render();
  root.querySelectorAll<HTMLElement>('.namedbubble').forEach((e, i) => {
    if (e.classList.contains('done') && !prev[i]?.includes('done')) e.classList.add('justdone');
    if (e.classList.contains('na') && !prev[i]?.includes('na')) e.classList.add('justna');
  });
  let b = root.querySelector<HTMLElement>('.selected');
  if (b) b.classList.add('bounce');
  if (rect) particles(rect, n, c, star);
  animate(score(reviewSession.d));
}

export function move(fn: () => void, keepScoreAnimation = false) {
  if (reviewSession.busy) return;
  reviewSession.busy = true;
  (
    root.querySelector<HTMLElement>('.questionBody') || root.querySelectorAll<HTMLElement>('.panel')[1]
  )?.classList.add('leave');
  setTimeout(() => {
    fn();
    reviewSession.busy = false;
    if (keepScoreAnimation) render('enter');
    else sync('enter');
  }, 180);
}

export let autoTimer: number | undefined;

export function queueAdvance() {
  clearTimeout(autoTimer);
  if (reviewSession.stage !== 'group' || expActive() || val(key()) === null) return;
  if (detailView() && reviewSession.d.cursor[reviewSession.g] < 5)
    move(() => reviewSession.d.cursor[reviewSession.g]++, true);
  else if (groupReady(reviewSession.g)) next();
  else if (detailView())
    move(
      () =>
        (reviewSession.d.cursor[reviewSession.g] = reviewSession.d.details[reviewSession.g].indexOf(null)),
      true,
    );
}

export function collapseMotion(fn: () => void) {
  if (reviewSession.busy) return;
  reviewSession.busy = true;
  root.querySelector<HTMLElement>('.questionBody')?.classList.add('collapseMotion');
  root
    .querySelectorAll<HTMLElement>('.stickyScore > .bars:has(.namedbubble)')
    .forEach((e) => e.classList.add('collapseMotion'));
  setTimeout(
    () => {
      fn();
      reviewSession.busy = false;
      sync();
    },
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300,
  );
}

export function next() {
  if (!groupReady(reviewSession.g)) {
    if (reviewSession.d.expanded[reviewSession.g]) {
      openDetail();
      reviewSession.d.cursor[reviewSession.g] = reviewSession.d.details[reviewSession.g].indexOf(null);
      sync('sub');
    }
    return;
  }
  move(() => {
    if (reviewSession.g < 2) visitGroup(reviewSession.g + 1);
    else enterBonus();
  });
}

export function complete() {
  return ppMissingKeys().length === 0;
}

type ReviewTarget = { name: string; id?: string };
type ResolveReviewTarget = () => Promise<ReviewTarget | undefined>;

export function beginSharedReview(game: ReviewTarget | ResolveReviewTarget) {
  pp639Choose(game);
}

function gameInput() {
  return `<input type="text" id="name" list="gamecatalog" placeholder="Search games or enter a title" autocomplete="off" value="${esc(reviewSession.d.name)}"><datalist id="gamecatalog">${catalog.map((x) => `<option value="${esc(x.name)}"></option>`).join('')}</datalist>`;
}

function rankings() {
  return (
    combined()
      .map(
        (x, i) =>
          `<div class="game row"><strong>${i + 1}. ${gameTitle(x.id, x.name)}</strong><span>${fmt(x.score)} · ${tier(x.score)} · ${x.reviews.length} review(s)</span></div>`,
      )
      .join('') || '<p class="muted">No ranked games yet.</p>'
  );
}

function awarded(x: ReviewDraft, k: string, v: Rating) {
  return v === 5 && activeKeys(x).includes(k) && x.awards[k]
    ? `<svg class="exceptional" viewBox="0 0 40 40" aria-label="Exceptional rating 6"><path fill="#efc44e" d="M20 1 26 13 39 15 29.5 25 32 38 20 31.5 8 38 10.5 25 1 15 14 13Z"/><text x="20" y="26" text-anchor="middle" fill="#111" font-size="19" font-weight="800">6</text></svg>`
    : esc(v);
}

export function enterBonus() {
  normalize(reviewSession.d);
  reviewSession.stage =
    (reviewSession.d.ppNewFlow && !reviewSession.d.deep) ||
    activeKeys(reviewSession.d).some((k) => val(k) === 5)
      ? 'bonus'
      : 'writing';
  window.scrollTo(0, 0);
}

export function bonusPage() {
  if (reviewSession.d.ppNewFlow && !reviewSession.d.deep) return pp639Bonus();
  return `<div class="panel enter bonusPage">${reviewBack()}<div class="eyebrow">OPTIONAL BONUS POINTS</div><h2>Bonus Points</h2><div class="stickyScore"><div class="score" id="score">${fmt(score(reviewSession.d))}</div>${tracker()}</div><p>${activeKeys(reviewSession.d).filter((k) => val(k) === 5).length === 1 ? 'Award one bonus point to a category you rated as flawless that deserves extra recognition.' : 'Award up to two bonus points to categories you rated as flawless that deserve extra recognition.'}</p>${activeKeys(
    reviewSession.d,
  )
    .filter((k) => val(k) === 5)
    .map(
      (k) =>
        `<button class="plain bonusChoice" data-awardkey="${k}" aria-pressed="${!!reviewSession.d.awards[k]}" ${bonus(reviewSession.d) >= 2 && !reviewSession.d.awards[k] ? 'disabled' : ''}><span>${name(k)}</span>${bonusChoiceContent(k)}</button>`,
    )
    .join('')}${btn('bonusnext', 'Continue to Written Review', 'primary')}</div>`;
}

function miniProgress() {
  let z = calc(reviewSession.d);
  return (
    track(z.score ?? 0, '#7662bd', 4) +
    (reviewSession.d.deep
      ? `<div class="miniRow">${groups.map((q, i) => track((z.groups[i].rate ?? 0) * 20, q.color, 5)).join('')}</div>`
      : '') +
    (reviewSession.stage === 'group' && detailView()
      ? `<div class="miniRow">${reviewSession.d.details[reviewSession.g].map((v) => track(v === null ? 0 : 100, v === 'NA' ? '#888' : groups[reviewSession.g].color, 4)).join('')}</div>`
      : '')
  );
}

export function dashboardState() {
  let el = root.querySelector<HTMLElement>('.stickyScore:has(#bars)');
  if (!el) {
    compactState = false;
    return;
  }
  let y = window.scrollY;
  if (y > 100) compactState = true;
  else if (y < 18) compactState = false;
  el.classList.toggle('compact', compactState);
}

export function commitOverall(rect: DOMRect, fn: () => void) {
  if (reviewSession.busy) return;
  reviewSession.busy = true;
  let fill = root.querySelector<HTMLElement>('#bars .fill');
  if (fill) fill.style.width = (reviewSession.d.overall ?? 0) * 20 + '%';
  particles(rect, 10, '#7662bd', false);
  setTimeout(
    () => {
      reviewSession.busy = false;
      fn();
    },
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260,
  );
}

export function refreshMini() {
  let e = root.querySelector<HTMLElement>('#miniProgress');
  if (e) e.innerHTML = miniProgress();
}

export function arrival(id: string | number) {
  let el = [...root.querySelectorAll<HTMLElement>('[data-expandreview]')]
    .find((e) => e.dataset.expandreview === id)
    ?.closest<HTMLElement>('.reviewentry');
  if (!el) return;
  let reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let max = document.documentElement.scrollHeight - innerHeight;
  window.scrollTo(0, max);
  let start = window.scrollY,
    target = Math.max(
      0,
      Math.min(max, el.getBoundingClientRect().top + start - innerHeight / 2 + el.offsetHeight / 2),
    ),
    cancel = false;
  let stop = () => (cancel = true);
  window.addEventListener('touchstart', stop, { once: true, passive: true });
  window.addEventListener('wheel', stop, { once: true, passive: true });
  let t0 = performance.now();
  function tick(t: number) {
    if (cancel || !el!.isConnected) {
      cleanup();
      return;
    }
    let f = reduce ? 1 : Math.min(1, (t - t0) / 1400);
    window.scrollTo(0, start + (target - start) * (1 - (1 - f) ** 3));
    if (f < 1) requestAnimationFrame(tick);
    else {
      cleanup();
      el!.classList.add('arrivalGlow');
      setTimeout(() => el!.classList.remove('arrivalGlow'), 1800);
    }
  }
  function cleanup() {
    window.removeEventListener('touchstart', stop);
    window.removeEventListener('wheel', stop);
  }
  requestAnimationFrame(tick);
}

export function refreshTools() {
  let ed = root.querySelector<HTMLElement>('#richEditor');
  if (!ed || !ed.contains(getSelection()?.anchorNode!)) return;
  root.querySelectorAll<HTMLElement>('[data-format]').forEach((b) => {
    let c = b.dataset.format;
    if (['bold', 'italic', 'underline', 'insertUnorderedList'].includes(c!)) {
      let active = document.queryCommandState(c!);
      b.classList.toggle('toolactive', active);
      b.setAttribute('aria-pressed', String(active));
    }
  });
}

function selectHistory(i: number) {
  let old = reviewLibrary.library.find((r) => r.id === navigation.selectedReview);
  if (!old) return;
  let h = pp632History(old),
    x = h[i];
  if (!x || x.id === navigation.selectedReview) return;
  let direction = i > h.indexOf(old) ? 1 : -1;
  navigation.selectedReview = x.id;
  let m = root.querySelector<HTMLElement>('#historyMarker'),
    line = root.querySelector<HTMLElement>('#pp632line'),
    px = 35 + (i * 260) / (h.length - 1),
    py = 110 - (score(x)! * 100) / 102;
  if (m) {
    let dx = +m.getAttribute('cx')! - px,
      dy = +m.getAttribute('cy')! - py;
    m.setAttribute('cx', String(px));
    m.setAttribute('cy', String(py));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      m.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'translate(0,0)' }], {
        duration: 180,
      });
    line!.setAttribute('x1', String(px));
    line!.setAttribute('x2', String(px));
  }
  let date = pp644date(x.saved);
  for (let id of ['pp632navdate']) root.querySelector<HTMLElement>('#' + id)!.textContent = date;
  root.querySelector<HTMLElement>('#pp632number')!.textContent = `Review ${i + 1} of ${h.length}`;
  for (let id of ['pp632navscore']) {
    let el = root.querySelector<HTMLElement>('#' + id);
    el!.textContent = fmt(score(x));
    el!.style.cssText = scoreStyle(score(x));
  }
  root.querySelector<HTMLButtonElement>('[data-pp632step="-1"]')!.disabled = i === 0;
  root.querySelector<HTMLButtonElement>('[data-pp632step="1"]')!.disabled = i === h.length - 1;
  const platform = root.querySelector<HTMLElement>('[data-review-platform-context]');
  if (platform) {
    platform.textContent = reviewPlatformText(x);
    platform.hidden = !platform.textContent;
  }
  root.querySelector<HTMLElement>('#historySocial')!.innerHTML = pp679History(x, true);
  root.querySelector<HTMLElement>('#historyDetails')!.innerHTML = reviewDetails(x);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    root.querySelector<HTMLElement>('#pp632body')!.animate(
      [
        { transform: `translateX(${direction * 22}px)`, opacity: 0.3 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: 200, easing: 'ease-out' },
    );
}

function graphPick(e: MouseEvent, svg: SVGSVGElement) {
  let x = reviewLibrary.library.find((r) => r.id === navigation.selectedReview);
  if (!x) return;
  let n = reviewLibrary.library.filter((r) => gameKey(r) === gameKey(x)).length;
  let p = svg.createSVGPoint();
  p.x = e.clientX;
  p.y = e.clientY;
  let q = p.matrixTransform(svg.getScreenCTM()!.inverse());
  selectHistory(Math.max(0, Math.min(n - 1, Math.round(((q.x - 35) / 260) * (n - 1)))));
}

export function stickyQuestions() {
  if (expActive()) return '';
  if (reviewSession.stage !== 'group') return '';
  return `${
    detailView()
      ? `<div class="bars">${groups[reviewSession.g].items
          .map((n, i) => {
            let v = reviewSession.d.details[reviewSession.g][i];
            return `<button class="bubble namedbubble ${v === 'NA' ? 'na' : num(v) ? 'done' : ''}" data-j="${i}" title="${n}" aria-label="${n}" style="outline:${i === reviewSession.d.cursor[reviewSession.g] ? '2px solid currentColor' : 'none'}"><span>${n}</span></button>`;
          })
          .join('')}</div>`
      : ''
  }`;
}

// Scoring renderer: preserve persistent dashboard elements.
export function renderScoring(markup: string) {
  let t = document.createElement('template');
  t.innerHTML = markup;
  let old = root.querySelector<HTMLElement>('.stickyScore:has(#bars)'),
    fresh = t.content.querySelector<HTMLElement>('.stickyScore:has(#bars)');
  if (!old || !fresh) {
    root.replaceChildren(t.content);
    return;
  }
  let oldBars = old.querySelector<HTMLElement>('#bars'),
    newBars = fresh.querySelector<HTMLElement>('#bars');
  if (
    newBars!.querySelectorAll<HTMLElement>('.primaryJump').length > 0 &&
    oldBars!.querySelectorAll<HTMLElement>('.primaryJump').length ===
      newBars!.querySelectorAll<HTMLElement>('.primaryJump').length
  ) {
    oldBars!
      .querySelectorAll<HTMLElement>('.collapseMotion')
      .forEach((e) => e.classList.remove('collapseMotion'));
    let os = oldBars!.querySelectorAll<HTMLElement>('.primaryJump'),
      ns = newBars!.querySelectorAll<HTMLElement>('.primaryJump');
    os.forEach((el, i) => {
      let n = ns[i];
      if (n.hasAttribute('aria-current')) el.setAttribute('aria-current', 'step');
      else el.removeAttribute('aria-current');
      el.querySelector<HTMLElement>('.expandedPoints')!.textContent =
        n.querySelector<HTMLElement>('.expandedPoints')!.textContent;
      let p = el.querySelector<HTMLElement>('.compactPoints'),
        target = +n.querySelector<HTMLElement>('.compactPoints')!.dataset.earned!;
      let from = +p!.textContent || 0;
      p!.dataset.earned = String(target);
      let start = performance.now();
      function tick(now: number) {
        if (!p!.isConnected || +p!.dataset.earned! !== target) return;
        let f = Math.min(1, (now - start) / 220);
        p!.textContent = String(Math.round(from + (target - from) * f));
        if (f < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      el.querySelector<HTMLElement>('.fill')!.style.width =
        n.querySelector<HTMLElement>('.fill')!.style.width;
    });
  } else oldBars!.replaceChildren(...newBars!.childNodes);
  let ob = old.querySelector<HTMLElement>('.bars:has(.namedbubble)'),
    nb = fresh.querySelector<HTMLElement>('.bars:has(.namedbubble)');
  if (
    ob &&
    nb &&
    (ob.firstElementChild as HTMLElement | null)?.title ===
      (nb.firstElementChild as HTMLElement | null)?.title
  ) {
    [...ob.children].forEach((e, i) => {
      let n = nb.children[i];
      e.className = n.className;
      (e as HTMLElement).style.outline = (n as HTMLElement).style.outline;
    });
  } else {
    ob?.remove();
    if (nb) old.append(nb);
  }
  let oldDock = old.querySelector<HTMLElement>('.expToggleDock'),
    dock = fresh.querySelector<HTMLElement>('.expToggleDock');
  if (!dock) oldDock?.remove();
  else if (!oldDock) old.append(dock);
  old.querySelector<HTMLElement>('#score')!.textContent =
    fresh.querySelector<HTMLElement>('#score')!.textContent;
  let before = [...t.content.childNodes];
  let idx = before.indexOf(fresh);
  let prior = [...root.childNodes];
  prior.forEach((n) => {
    if (n !== old) n.remove();
  });
  before.slice(0, idx).forEach((n) => root.insertBefore(n, old));
  before.slice(idx + 1).forEach((n) => root.append(n));
}

function writtenRows(x: SavedReview) {
  return reviewLibrary.library
    .filter(
      (r) =>
        gameKey(r) === gameKey(x) &&
        (() => {
          let t = document.createElement('template');
          t.innerHTML = written(r);
          return !!t.content.textContent.trim();
        })(),
    )
    .sort((a, b) => b.saved - a.saved);
}

let writtenScroll = 0;

let writtenListScroll = 0;

let writtenId: string | null = null;
let openedWrittenFromList = false;

function writtenPreview(r: SavedReview) {
  if (r.containsSpoilers === true && !spoilerWasRevealed(spoilerReviewKey(r))) return '🤫 This review may contain spoilers';
  let t = document.createElement('template');
  t.innerHTML = written(r);
  return esc(t.content.textContent.replace(/\s+/g, ' ').trim());
}

export function writtenPage() {
  let x = reviewLibrary.library.find((r) => r.id === navigation.selectedReview),
    r = reviewLibrary.library.find((r) => r.id === writtenId);
  if (!x) return sectionPage('Reviews', lib());
  let full = navigation.page === 'writtenfull' && r;
  return `<div class="profileview profileScreen"><div class="sectionhead"><button class="profileback" data-writtenback aria-label="Back">${ico('Back')}</button><h2>${full ? 'Written Review' : 'Written Reviews'}</h2></div><h3>${gameTitle(gameKey(x), x.name)}</h3>${
    full
      ? `<div class="row"><small>${pp644date(r!.saved)}${reviewPlatformText(r!) ? ' · ' + esc(reviewPlatformText(r!)) : ''}</small><strong class="scoretile" style="${scoreStyle(score(r!))}">${fmt(score(r!))}</strong></div><div class="written">${publishedWritten(r!)}</div>${pp679History(r!, true)}${writtenRows(x).length > 1 && !openedWrittenFromList ? `<button class="plain" data-writtenall>All written reviews</button>` : ''}`
      : writtenRows(x)
          .map(
            (r) =>
              `<article class="reviewentry"><button class="reviewrow writtenRow" data-writtenid="${esc(r.id)}"><strong class="scoretile" style="${scoreStyle(score(r))}">${fmt(score(r))}</strong><span class="reviewtitle"><strong>${pp644date(r.saved)}</strong><small class="writtenPreview">${writtenPreview(r)}</small></span><span>›</span></button>${pp679History(r, false)}</article>`,
          )
          .join('') || '<p class="muted">No written reviews yet.</p>'
  }</div>`;
}

export function reviewBack() {
  return `<button class="reviewBack" data-a="reviewback" aria-label="Back" title="Back">${ico('Back')}</button>`;
}

export function bonusChoiceContent(k: string) {
  return `<span class="bonusRating ${reviewSession.d.awards[k] ? 'awarded' : ''}">${awarded(reviewSession.d, k, 5)}</span><span class="bonusToggle ${reviewSession.d.awards[k] ? 'checked' : ''}">${reviewSession.d.awards[k] ? '✓' : '+1'}</span>`;
}

// EXPANDED REVIEW FEATURE: presentation only, shared scoring and persistence.
export function expDefault() {
  return readPref<'guided' | 'expanded'>('playprint.reviewLayout', 'guided') === 'expanded';
}

export function expActive() {
  return (
    navigation.page === 'review' &&
    reviewSession.stage === 'group' &&
    reviewSession.d.reviewLayout === 'expanded'
  );
}

export function expEnable() {
  reviewSession.d.reviewLayout = 'expanded';
  reviewSession.d.deep = true;
  reviewSession.d.expanded = [true, true, true];
  reviewSession.d.collapsed = [false, false, false];
  reviewSession.d.detailDefault = true;
  reviewSession.stage = 'group';
}

function expFirst() {
  for (let i = 0; i < 3; i++) {
    let j = reviewSession.d.details[i].findIndex((v) => v === null);
    if (j >= 0) return [i, j];
  }
  return [2, 5];
}

export function expToggle(on: boolean) {
  return `<button class="plain expToggle" data-exp="toggle" aria-label="${on ? 'Guided View' : 'Expanded View'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${on ? '<path d="M4 4l6 6M5 10h5V5M20 20l-6-6m0 5v-5h5"/>' : '<path d="M10 10L4 4m0 5V4h5m5 10 6 6m0-5v5h-5"/>'}</svg></button>`;
}

export function expPreference() {
  return `<div class="panel"><h3>Preferred Review Layout</h3><div class="themechoices">${['guided', 'expanded'].map((m) => `<button class="plain ${(expDefault() ? 'expanded' : 'guided') === m ? 'chosen' : ''}" data-exp="pref:${m}">${m === 'guided' ? 'Guided View' : 'Expanded View'}</button>`).join('')}</div></div>`;
}

function expShort(n: string) {
  return (
    {
      Enjoyment: 'Fun, engagement and satisfaction.',
      Mechanics: 'Quality of gameplay systems and ideas.',
      Controls: 'Responsiveness, comfort and intuition.',
      Challenge: 'Difficulty, balance and challenges.',
      'Level Design': 'Design and structure of playable spaces.',
      Progression: 'Advancement, rewards and development.',
      Depth: 'Meaningful layers and possibilities.',
      Story: 'Narrative quality and storytelling.',
      Characters: 'Personalities and development.',
      Worldbuilding: 'Setting, lore and environmental detail.',
      Variety: 'Different experiences without repetition.',
      Replayability: 'Reward and enjoyment of revisiting.',
      Visuals: 'Graphics, lighting and visual effects.',
      'Art Direction': 'Artistic identity and consistency.',
      Music: 'Quality and effectiveness of the soundtrack.',
      'Sound Design': 'Effects, ambience and voice acting.',
      Performance: 'Stability, frame rate and optimization.',
      'Menus & UI': 'Menus, navigation and information.',
    }[n] || descriptions[n]
  );
}

function expRow(i: number, j: number) {
  let n = groups[i].items[j],
    k = `d${i}:${j}`,
    v = val(k),
    max = calc(reviewSession.d).groups[i].parts.find((p) => p.j === j)?.max ?? 0;
  return `<div class="expQuestion" id="expQ${i}_${j}"><strong>${esc(n)}</strong><div class="expDesc" title="${esc(descriptions[n])}">${esc(expShort(n))}</div><div class="ratings expRatings">${colors.map((c, r) => `<button class="rating ${v === r ? 'selected' : ''} ${v !== null && v !== r ? 'expFaded' : ''}" data-exp="rate:${i}:${j}:${r}" aria-pressed="${v === r}" style="--ratingColor:${c};background:${c};color:${r === 3 || r === 4 ? '#161616' : 'white'}">${r}</button>`).join('')}</div><div class="row"><button class="plain expNA ${v === 'NA' ? 'excluded' : ''}" data-exp="rate:${i}:${j}:NA" aria-pressed="${v === 'NA'}">${v === 'NA' ? '✓ ' : ''}Not relevant / No opinion</button><small class="muted">${v === 'NA' ? 'Redistributed' : `Worth ${fmt(max)} points`}</small></div></div>`;
}

export function expView() {
  return `<div class="expView"><div class="row expControls">${reviewBack()}<button class="tag" data-exp="default">${expDefault() ? 'Default layout ✓' : 'Make default'}</button></div>${groups.map((q, i) => `<section class="expSection" id="expGroup${i}" style="--groupColor:${q.color}"><header class="expHeader"><h2>${q.name}</h2><div class="bars">${q.items.map((n, j) => `<button class="bubble namedbubble ${val(`d${i}:${j}`) === 'NA' ? 'na' : num(val(`d${i}:${j}`)) ? 'done' : ''}" data-exp="jump:${i}:${j}" title="${esc(n)}"><span>${esc(n)}</span></button>`).join('')}</div></header>${q.items.map((_, j) => expRow(i, j)).join('')}</section>`).join('')}<button class="primary" data-exp="finish"  >Continue to Bonus Points</button><p class="muted">${complete() ? 'All questions completed.' : 'Rate or exclude every question to continue.'}</p></div>`;
}

function expMeasure() {
  let el = root.querySelector<HTMLElement>('.expView'),
    dash = root.querySelector<HTMLElement>('.stickyScore:has(#bars)');
  if (!el || !dash) return;
  let h = Math.ceil(dash.getBoundingClientRect().height);
  el.style.setProperty('--expTop', h + 'px');
  let sections = [...el.querySelectorAll<HTMLElement>('.expSection')];
  let active = 0;
  sections.forEach((x, i) => {
    if (x.getBoundingClientRect().top <= h + 8) active = i;
  });
  reviewSession.g = active;
  root.querySelectorAll<HTMLElement>('[data-primaryjump]').forEach((b, i) => {
    if (i === reviewSession.g) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
  root
    .querySelector<HTMLElement>('.activeCategoryOutline')
    ?.style.setProperty('--active-index', String(reviewSession.g));
}

export function expJump(i: number, j?: number) {
  let el = document.getElementById(j === undefined ? 'expGroup' + i : `expQ${i}_${j}`);
  if (!el) return;
  let h = root.querySelector<HTMLElement>('.stickyScore')?.offsetHeight || 0;
  let extra =
    j === undefined
      ? 0
      : el.closest<HTMLElement>('.expSection')!.querySelector<HTMLElement>('.expHeader')!.offsetHeight;
  window.scrollTo({
    top: Math.max(0, window.scrollY + el.getBoundingClientRect().top - h - extra - 8),
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}

function pp639Choose(game: ReviewTarget | ResolveReviewTarget) {
  const q = v61dialog(
    '<h3>How deep do you want to go?</h3><p>Choose how you would like to review this game.</p><button type="button" data-kind="quick">Quick Review</button><button type="button" data-kind="detail">Detailed Review</button><button type="button" class="ppStandaloneDismiss" data-close>Never Mind</button>',
  );
  q.classList.add('ppPopup', 'pp6310choose');
  let resolving = false;
  q.onclick = async (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button || !q.open) return;
    if (button.hasAttribute('data-close')) {
      q.close();
      return;
    }
    const kind = button.dataset.kind;
    if (resolving || (kind !== 'quick' && kind !== 'detail')) return;
    resolving = true;
    let target: ReviewTarget | undefined;
    try {
      target = typeof game === 'function' ? await game() : game;
    } finally {
      resolving = false;
    }
    if (!target || !q.open) return;
    replaceBrowserOverlayOnNextRoute(q);
    q.close();
    reviewSession.d = blank();
    reviewSession.d.name = target.name;
    reviewSession.d.gameId = target.id;
    const suggestedPlatform = suggestedPlayPlatform(gameKey(reviewSession.d));
    if (suggestedPlatform) reviewSession.d.platform = suggestedPlatform;
    reviewSession.d.reviewLayout = 'guided';
    navigation.page = 'review';
    reviewSession.stage = 'overall';
    reviewSession.g = 0;
    reviewSession.warning = false;
    if (kind === 'detail') {
      reviewSession.d.deep = true;
      reviewSession.d.expanded = [true, true, true];
      reviewSession.d.collapsed = [false, false, false];
      reviewSession.d.detailDefault = true;
      reviewSession.stage = 'group';
      if (expDefault()) expEnable();
    }
    reviewSession.settings = readPref('playprint.askWeights', false);
    sync('main');
  };
}

function pp639Bonus() {
  let n = bonus(reviewSession.d);
  return `<div class="panel enter bonusPage">${reviewBack()}<div class="eyebrow">OPTIONAL BONUS POINTS</div><h2>Bonus Points</h2><div class="stickyScore"><div class="score" id="score">${fmt(score(reviewSession.d))}</div>${tracker()}</div><h3 class="pp6310bonusTitle">Award Bonus Points</h3><p class="pp6310bonusTitle">Give this game up to two extra points.</p><div class="pp6310counter"><button data-quickbonus="-1" aria-label="Remove bonus point" ${n === 0 ? 'disabled' : ''}>−</button><output aria-live="polite">${n}</output><button data-quickbonus="1" aria-label="Add bonus point" ${n === 2 ? 'disabled' : ''}>+</button></div>${btn('bonusnext', 'Continue to Written Review', 'primary')}</div>`;
}

export function attachReviewEditor() {
  const mountPlatform = () => {
    const host = root.querySelector<HTMLElement>('[data-review-platform-host]');
    if (!host) return;
    bindPlatformSelector(host, platform => {
      if (reviewSession.stage !== 'writing' || !host.isConnected) return;
      reviewSession.d.platform = platform ?? null;
      saveDraft();
    });
  };
  // Browser-back and draft restoration can render the editor without sync().
  new MutationObserver(mountPlatform).observe(root, { childList: true });
  mountPlatform();
  root.addEventListener('input', event => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.matches('[data-review-hours]') ||
      reviewSession.stage !== 'writing') return;
    target.setCustomValidity('');
    const result = enteredPlayHours(target.value);
    if (!result.valid) return;
    hoursTouched.add(reviewSession.d);
    const previous = reviewLibrary.library.find(review => review.id === reviewSession.d.id);
    setReviewPlayHours(reviewSession.d, result.hours, previous, Date.now(), true);
    saveDraft();
  });
  document.addEventListener('selectionchange', refreshTools);
  root.addEventListener('click', (e) => {
    let a = (e.target as HTMLElement).closest<HTMLAnchorElement>('#richEditor a');
    if (a) {
      e.preventDefault();
      if (confirm('Open ' + a.href + '?')) window.open(a.href, '_blank', 'noopener,noreferrer');
    }
  });
  window.addEventListener('scroll', () => dashboardState(), { passive: true });
  root.addEventListener('click', (e) => {
    let p = (e.target as HTMLElement).closest<HTMLElement>('[data-history-point]');
    if (p) selectHistory(+p.dataset.historyPoint!);
  });
  root.addEventListener('keydown', (e) => {
    let p = (e.target as HTMLElement).closest<HTMLElement>('[data-history-point]');
    if (p && ['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      selectHistory(+p.dataset.historyPoint!);
    }
  });
  root.addEventListener('click', (e) => {
    let b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.hasAttribute('data-writtenlist')) {
      writtenScroll = window.scrollY;
      const selected = reviewLibrary.library.find((review) => review.id === navigation.selectedReview);
      writtenId = selected ? writtenRows(selected)[0]?.id ?? null : null;
      openedWrittenFromList = false;
      navigation.page = writtenId ? 'writtenfull' : 'writtenlist';
      render();
      window.scrollTo(0, 0);
    } else if (b.hasAttribute('data-writtenall')) {
      navigation.page = 'writtenlist';
      render();
      window.scrollTo(0, 0);
    } else if (b.hasAttribute('data-writtenid')) {
      openedWrittenFromList = true;
      writtenListScroll = window.scrollY;
      writtenId = b.dataset.writtenid!;
      navigation.page = 'writtenfull';
      render();
      window.scrollTo(0, 0);
    } else if (b.hasAttribute('data-writtenback')) {
      if (navigateBrowserBack()) return;
      const returnToList = navigation.page === 'writtenfull' && openedWrittenFromList;
      navigation.page = returnToList ? 'writtenlist' : 'reviewdetail';
      render();
      window.scrollTo(0, returnToList ? writtenListScroll : writtenScroll);
    }
  });
}

export function attachExpandedReview() {
  root.addEventListener(
    'click',
    (e) => {
      let b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-exp]');
      let primary = (e.target as HTMLElement).closest<HTMLElement>('[data-primaryjump]');
      if (!b && !(primary && expActive())) return;
      e.stopImmediatePropagation();
      if (reviewSession.busy) return;
      if (primary) {
        expJump(+primary.dataset.primaryjump!);
        return;
      }
      let [a, i, j, r] = b!.dataset.exp!.split(':');
      if (a === 'pref') {
        writePref('playprint.reviewLayout', i);
        render();
        return;
      }
      if (a === 'default') {
        writePref('playprint.reviewLayout', 'expanded');
        b!.textContent = 'Default layout ✓';
        return;
      }
      if (a === 'toggle') {
        let [i, j] = expFirst();
        if (expActive()) {
          reviewSession.d.reviewLayout = 'guided';
          reviewSession.g = i;
          reviewSession.d.cursor[i] = j;
          sync();
          window.scrollTo(0, 0);
        } else {
          expEnable();
          reviewSession.g = i;
          reviewSession.d.cursor[i] = j;
          sync();
          requestAnimationFrame(() => expJump(i, j));
        }
        return;
      }
      if (a === 'jump') {
        expJump(+i, +j);
        return;
      }
      if (a === 'finish') {
        if (complete()) {
          enterBonus();
          sync('enter');
        } else ppMissing(false);
        return;
      }
      if (a === 'rate') {
        let k = `d${i}:${j}`,
          v: Rating = r === 'NA' ? (val(k) === 'NA' ? null : 'NA') : +r,
          rect = b!.getBoundingClientRect();
        set(k, v);
        normalize(reviewSession.d);
        let y = window.scrollY;
        render();
        window.scrollTo(0, y);
        animate(score(reviewSession.d));
        let bubble = root.querySelector<HTMLElement>(`[data-exp="jump:${i}:${j}"]`);
        if (bubble && v !== null) {
          bubble.classList.remove('justdone', 'justna');
          void bubble.offsetWidth;
          bubble.classList.add(v === 'NA' ? 'justna' : 'justdone');
        }
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
          particles(
            rect,
            typeof v === 'number' ? v : v === 'NA' ? 5 : 0,
            typeof v === 'number' ? colors[v] : '#888',
            false,
          );
        expMeasure();
      }
    },
    true,
  );
  window.addEventListener('scroll', expMeasure, { passive: true });
  window.addEventListener('resize', expMeasure);
  new MutationObserver(() => {
    requestAnimationFrame(expMeasure);
  }).observe(root, { childList: true });
}

export function attachReviewHistory() {
  root.addEventListener('click', (e) => {
    let b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-pp632step]');
    if (!b) return;
    let x = reviewLibrary.library.find((r) => r.id === navigation.selectedReview);
    if (x) selectHistory(pp632History(x).indexOf(x) + Number(b.dataset.pp632step));
  });
}

export function attachQuickReviewActions() {
  root.addEventListener(
    'click',
    (e) => {
      let b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-quickbonus]');
      if (!b || b.disabled) return;
      e.stopImmediatePropagation();
      let delta = +b.dataset.quickbonus!,
        n = bonus(reviewSession.d),
        rect = b.getBoundingClientRect(),
        old = root.querySelector<HTMLElement>(`[data-star-slot="${n - 1}"]`)?.getBoundingClientRect();
      reviewSession.d.quickBonus = Math.max(0, Math.min(2, n + delta));
      if (reviewSession.d.quickBonus === n) return;
      update(delta > 0 ? rect : null!, 16, '#efbb29', true);
      if (delta > 0) flyStar(rect);
      else if (old && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        let star = document.createElement('span');
        star.className = 'flyStar';
        star.textContent = '★';
        document.body.append(star);
        let r = star.getBoundingClientRect();
        star.style.left = old.left + old.width / 2 - r.width / 2 + 'px';
        star.style.top = old.top + old.height / 2 - r.height / 2 + 'px';
        let anim = star.animate(
          [
            { transform: 'scale(.8)', opacity: 1 },
            {
              transform: `translate(${rect.left + rect.width / 2 - old.left - old.width / 2}px,${rect.top + rect.height / 2 - old.top - old.height / 2}px) scale(1.2)`,
              opacity: 0,
            },
          ],
          { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)' },
        );
        anim.onfinish = () => star.remove();
        anim.oncancel = () => star.remove();
      }
    },
    true,
  );
  root.addEventListener(
    'click',
    (e) => {
      if (!(e.target as HTMLElement).closest<HTMLElement>('[data-pp6310exit]')) return;
      e.stopImmediatePropagation();
      if (reviewSession.busy) return;
      let q = v61dialog(
        '<div class="pp631alert">!</div><h3>Exit review?</h3><p>Your current review progress will be lost. Are you sure you want to exit?</p><div class="v626buttons"><button data-cancel>Keep Reviewing</button><button data-exit>Exit Review</button></div>',
      );
      q.classList.add('pp6310exitDialog', 'pp631clearDialog');
      q.querySelector<HTMLElement>('[data-cancel]')!.onclick = () => q.close();
      q.querySelector<HTMLElement>('[data-exit]')!.onclick = () => {
        q.close();
        clearTimeout(autoTimer);
        writePref('playprint.draft.v1', null);
        reviewSession.d = blank();
        navigation.page = 'review';
        reviewSession.stage = 'select';
        reviewSession.g = 0;
        reviewSession.settings = false;
        reviewSession.warning = false;
        reviewSession.notice = '';
        reviewSession.busy = false;
        sync();
        window.scrollTo(0, 0);
      };
    },
    true,
  );
}
