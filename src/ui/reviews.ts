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
import { catalog, gameKey } from '../services/catalog.js';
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
import { favorites, prioritySliders, priorityWheel } from './settings.js';
import { ppMissing, render, sectionPage } from './shell.js';
import { tierLists, v624name, v624transition, v6newDraft } from './tier-lists.js';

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

export const fmt = (x: unknown) => (num(x) ? String(Math.round(x)) : 'Â·');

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
        return `<button type="button" data-primaryjump="${i}" class="cell primaryJump ${anim === 'main' ? 'reveal' : ''}" ${reviewSession.stage === 'group' && i === reviewSession.g ? 'aria-current="step"' : ''} style="animation-delay:${i * 65}ms"><div class="muted">${q.name}</div><strong class="expandedPoints">${z.known ? Math.round(z.earned) : 'Â·'} / ${displayMax(reviewSession.d)[i]}</strong><strong class="compactPoints" data-earned="${Math.round(z.earned)}">${Math.round(z.earned)}</strong>${track((z.rate ?? 0) * 20, q.color)}</button>`;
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
  return `<p class="description">${descriptions[name(k)]}</p><div class="ratingDescription">${num(v) ? labels[v] : v === 'NA' ? 'Excluded from score' : 'Select your rating'}</div><div class="ratings">${colors.map((c, i) => `<button class="rating ${v === i ? 'selected' : ''}" data-r="${i}" style="background:${c};color:${i === 3 || i === 4 ? '#161616' : 'white'}">${i}</button>`).join('')}</div>${k !== 'o' ? btn('na', v === 'NA' ? 'âœ“ Not relevant / No opinion' : 'Not relevant / No opinion', v === 'NA' ? 'plain excluded' : 'plain') : ''}<div class="points" id="points"></div>`;
}

export function weights() {
  return `<div class="panel reveal"><h2>Scoring Preferences</h2><p>Adjust the sliders to prioritize what matters most to you. The higher priority a category has, the more influence it has on your overall score.</p><p class="muted">Applies to this review only.</p><div id="reviewPriorityWheel">${priorityWheel(reviewSession.d.weights)}</div>${prioritySliders(reviewSession.d.weights, 'w')}<p class="muted">Excluded ratings redistribute their points across all applicable parts of the review.</p>${btn('resetweights', 'Use profile preferences')}${btn('weights', 'Done', 'primary')}</div>`;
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

export function journalView() {
  return `<div class="journalPanel"><h3>Play Journal</h3>${pp64entries(gameKey(reviewSession.d))}<button data-64="journalnew" data-id="${esc(gameKey(reviewSession.d))}">ï¼‹ New Journal Entry</button></div>`;
}

export function writing() {
  return `<div class="panel writingPanel enter">${reviewBack()}<div class="eyebrow">WRITTEN REVIEW Â· OPTIONAL</div><h2>${esc(reviewSession.d.name)}</h2><div class="writingTools">${[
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
    )}<button class="tag ppBook" data-a="journal" aria-label="Play Journal" aria-expanded="${journalState.journalOpen}">${ppIcon('book')}</button></div><div id="journalHost">${journalState.journalOpen ? journalView() : ''}</div><div id="richEditor" class="richEditor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Written review">${written(reviewSession.d)}</div>${btn('submitreview', 'Submit Review', 'primary')}${btn('draft', 'Save Draft')}${btn('discarddraft', 'Discard draft')}</div>`;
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
        `<span data-star-slot="${i}" class="${i < bonus(reviewSession.d) ? 'used' : ''}">${i < bonus(reviewSession.d) ? 'â˜…' : 'â˜†'}</span>`,
    )
    .join('')}</div></div>`;
}

export function flyStar(rect: DOMRect) {
  let t = root.querySelector<HTMLElement>(`[data-star-slot="${bonus(reviewSession.d) - 1}"]`);
  if (!t || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let r = t.getBoundingClientRect(),
    e = document.createElement('span');
  e.className = 'flyStar';
  e.textContent = 'â˜…';
  e.style.left = rect.left + rect.width / 2 + 'px';
  e.style.top = rect.top + rect.height / 2 + 'px';
  document.body.append(e);
  let er = e.getBoundingClientRect();
  e.style.left = rect.left + rect.width / 2 - er.width / 2 + 'px';
  e.style.top = rect.top + rect.height / 2 - er.height / 2 + 'px';
  t.textContent = 'â˜†';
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
      t.textContent = 'â˜…';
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
  return `<div class="finalchart"><svg viewBox="0 0 120 120" role="img" aria-label="Calculated score ${calculated} percent, Personal Adjustment ${adjustment >= 0 ? '+' : 'âˆ’'}${Math.abs(adjustment)} points, final score ${final} percent"><circle cx="60" cy="60" r="43" fill="none" stroke="#858585" stroke-width="24"/>${slices}${adjustmentArc}</svg><div class="ppRingCenter"><strong>${final}%</strong><small>Final score</small></div><div class="ppRingLegend"><small>Calculated ${calculated}%</small>${groups.map((q, i) => `<div class="row"><span style="color:${q.color}">${q.name}</span><strong>${shown[i]}</strong></div>`).join('')}<small class="ringBonus">${adjustment ? `Personal Adjustment ${adjustment > 0 ? '+' : 'âˆ’'}${Math.abs(adjustment)}` : bonus(x) ? `Bonus +${bonus(x)}` : 'No adjustment'}</small></div></div>`;
}

export function summary() {
  let value = score(reviewSession.d),
    chart = reviewRing(reviewSession.d);
  return `<div class="panel finalscreen enter"><div class="eyebrow">REVIEW COMPLETE</div><h2>${esc(reviewSession.d.name || 'Your game')}</h2><div class="finalhero"><div class="score" id="finalscore">${fmt(value)}</div><strong class="finaltier" style="color:${tier(value) === 'S' ? '#d6a72b' : 'inherit'}">${tier(value)} Tier</strong>${Array.from({ length: 24 }, (_, i) => `<i class="confetti" style="left:${(i * 37) % 96}%;background:${['#d6a72b', '#3478bb', '#268b78', '#7662bd'][i % 4]};animation-delay:${i * 19}ms;transform:rotate(${i * 31}deg)"></i>`).join('')}</div>${chart}<div class="pp633shareRow"><button class="pp631share pp633share" data-pp633share>${pp633Icon('share')}Share</button></div>${btn('donefinal', 'Done', 'primary')}${btn('editreview', 'Edit review')}${reviewSession.d.deep ? groups.map((q, i) => `<button class="tag" data-edit="${i}">Edit ${q.name}</button>`).join('') : ''}</div>`;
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
  return `<section class="panel ppPersonalScore enter"><div class="eyebrow ppGoldText">PERSONAL ADJUSTMENT</div><h2>${esc(reviewSession.d.name)}</h2><output class="ppPersonalFinal" id="personalFinal">${final}% <small class="${adjustment > 0 ? 'positive' : adjustment < 0 ? 'negative' : ''}" id="personalDelta">${adjustment > 0 ? '+' : ''}${adjustment}</small></output><p>Calculated score: <strong id="personalCalculated">${calculated}%</strong></p><label class="ppPersonalSliderLabel" for="personalSlider">Choose your final score</label><div class="ppPersonalSlider"><div class="ppPersonalTrack" aria-hidden="true"><span class="ppPersonalNeutral" id="personalNeutral" style="width:${neutral}%"></span><span class="ppPersonalDelta ${adjustment > 0 ? 'positive' : adjustment < 0 ? 'negative' : ''}" id="personalSegment" style="left:${deltaStart}%;width:${deltaWidth}%"></span><i id="personalMarker" style="left:${calculated}%"></i></div><input id="personalSlider" type="range" min="0" max="100" step="1" value="${final}" aria-label="Personal adjustment final score"></div><p class="muted">Give the game the score you feel it deserves. Your individual category ratings will remain unchanged.</p><div class="ppPersonalActions"><button class="plain" data-a="resetadjust">Reset to Calculated Score</button>${btn('confirmadjust', 'Finish Review', 'primary')}</div></section>`;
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

export function savedReviewPage() {
  let x = reviewLibrary.library.find((r) => r.id === navigation.selectedReview);
  if (!x) return sectionPage('Reviews', lib());
  let h = pp632Histw×ù¶‰Ëkºwµç]™[\İ[™\Šˆ	ØÛXÚÉËˆ
JHOˆÂˆ]ÛH
K\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İS[[Y[Š	ÖÙ]K]—IÊNÂˆYˆ
Û	‰ˆ×ŠØÛÜNŸ[ÙNŠKË\İ
Û™]\Ù]ˆJJHÂˆŒÙ[XİYH	ÉÎÂˆY\“\İËXˆH	Ø]]ÉÎÂˆBˆ]ˆH
K\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İS]Û‘[[Y[Š	ÖÙ]K]ŒIÊNÂˆYˆ
XŠH™]\›ÂˆKœİÜ[[YYX]T›ÜYØ][ÛŠ
NÂˆ]HH‹™]\Ù]ŒÂˆYˆ
HOOH	ÜØ]™Y	ÊHÂˆY\“\İËXˆH	ÜØ]™Y	ÎÂˆŒ˜[œÚ][ÛŠ
NÂˆBˆYˆ
HOOH	Ø˜XÚÉÊHÂˆY\“\İËXˆH	Ø]]ÉÎÂˆŒ˜[œÚ][ÛŠ
NÂˆBˆYˆ
HOOH	ØÜ™X]IÊHÂˆYˆ
Œ\™\İ[YJ
JH™]\›ÂˆY\“\İË™˜YH›™]Ñ˜Y

NÂˆY\“\İËXˆH	Øİ\İÛIÎÂˆY\“\İËŒYY][™ÈH˜[ÙNÂˆŒ˜[œÚ][ÛŠ
NÂˆŒ˜[YJ
NÂˆBˆYˆ
HOOH	Ø[Ø[Y\ÉÊHÂˆY\“\İËœXÚÈKœØÛÜHH	ÉÎÂˆœ™Yœ™\Ú

NÂˆBˆYˆ
HOOH	Ú[\Ü	ÊHÂˆ]ÈHŒYX[ÙÊˆÏ’[\Üœ›ÛHØ[YTÚ[ÚÏ‰İ˜ÛÛXİ[ÛœË›X\

ËJHOˆ]ˆÛ\ÜÏHœ›İÈİ›Û™Ï‰Ù\ØÊË›˜[YJ_OÜİ›Û™Ï]Ûˆ]KXœ›İÜÙOH‰Ú_H”Ù[XİØ[Y\ÏØ]Û]Ûˆ]KX[H‰Ú_H’[\Ü[Ø]ÛÙ]˜
Kš›Ú[Š	ÉÊH	Ï“›ÈØ[YTÚ[ˆÛÛXİ[ÛœÈY]Ü‰ßO]Ûˆ]KXÛÜÙOØ[˜Ù[Ø]Û˜ˆ
NÂˆË›Û˜ÛXÚÈH
JHOˆÂˆ]ˆH
K\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İ
	Ø]Û‰ÊNÂˆYˆ
XŠH™]\›ÂˆYˆ
‹š\Ğ]šX]J	Ù]KXÛÜÙIÊJH™]\›ˆË˜ÛÜÙJ
NÂˆ]ÈH˜ÛÛXİ[ÛœÖÊÊ‹™]\Ù]˜œ›İÜÙHÏÈ‹™]\Ù]˜[
HWNÂˆYˆ
XÊH™]\›ÂˆY\“\İËœXÚÈKœØÛÜHHËšYÂˆYˆ
‹™]\Ù]˜[OOH[™Yš[™Y
BˆY\“\İËœXÚÈKšYÈHË‹‹›™]ÈÙ]
Ë‹‹Y\“\İËœXÚÈKšYË‹‹˜Ë™Ø[Y\×JWNÂˆË˜ÛÜÙJ
NÂˆœ™Yœ™\Ú

NÂˆNÂˆBˆKˆYKˆ
NÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	ØÛXÚÉËˆ
JHOˆÂˆ]ˆH
K\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İS]Û‘[[Y[Š	ÖÙ]K]—IÊNÂˆYˆ
XŠH™]\›ÂˆKœİÜ[[YYX]T›ÜYØ][ÛŠ
NÂˆYˆ
œİ\™\ÜÊHÂˆœİ\™\ÜÈH˜[ÙNÂˆ™]\›ÂˆBˆ]ØK‹‹œ™\İHH‹™]\Ù]ˆKœÜ]
	Î‰ÊKˆˆH™\İš›Ú[Š	Î‰ÊKˆÈH˜ÛÛ
˜ÚY
NÂˆYˆ
HOOH	ØYY\‰ÊHÂˆ›Ü[”XÚÙ\Š	İY\‰È
È‹×KœØÛÜJNÂˆ™]\›ÂˆBˆYˆ
HOOH	İ]YY]	ÊHÂˆY\“\İËŒYY][™ÈHYNÂˆœ™Yœ™\Ú

NÂˆ›Ûİœ]Y\TÙ[XİÜS[œ][[Y[Š	Èİ›\İ˜[YIÊOË™›Øİ\Ê
NÂˆ™]\›ÂˆBˆYˆ
HOOH	İ]XÛÛ™š\›IÊHÂˆYˆ
Y\“\İË™˜YK›˜[YKš[J
JHÂˆY\“\İËŒYY][™ÈH˜[ÙNÂˆœ™Yœ™\Ú

NÂˆBˆ™]\›ÂˆBˆYˆ
HOOH	İšY]Û\İ	ÊHÂˆŒ]šY]ÊŠNÂˆ™]\›ÂˆBˆYˆ
HOOH	Û\İY[IÊHÂˆŒ[Y[JŠNÂˆ™]\›ÂˆBˆYˆ
HOOH	Ù^Ü	ÊHÂˆŒY^Ü
ŠNÂˆ™]\›ÂˆBˆYˆ
HOOH	Ú[\	ÊHÂˆØİ[Y[™Ù][[Y[RY
	İY\‰È
ÈŠOËœØÜ›Û[ÕšY]ÊÂˆ™Z]š[ÜˆX]ÚYYXJ	Ê™Y™\œË\™YXÙY[[İ[Ûˆ™YXÙJIÊK›X]Ú\ÈÈ	Ø]]ÉÈˆ	ÜÛ[Ûİ	ËˆJNÂˆ™]\›ÂˆBˆYˆ
HOOH	Û[ÙIÊH›[ÙHHÂˆYˆ
HOOH	İX‰ÊHÂˆY\“\İËXˆHÂˆYˆ
ˆOOH	Øİ\İÛIÈ	‰ˆ]Y\“\İË™˜Y
HY\“\İË™˜YH›™]Ñ˜Y

NÂˆBˆYˆ
HOOH	ÜØÛÜIÊHÂˆ]ÛHH]œØÛÜNÂˆœØÛÜHHÂˆœØ]™J
NÂˆœ™Yœ™\Ú

NÂˆ]›ÛH›Ûİœ]Y\TÙ[XİÜS[[Y[Š	ËŒœØÛÜY›Û	ÊNÂˆYˆ
›Û	‰ˆÛOOHH]ŠHÂˆ›Û˜Û\ÜÓ\İÙÙÛJ	ÛÜ[‰ËÛ
NÂˆ›Û™Ù]›İ[™[™ĞÛY[™Xİ

NÂˆ™\]Y\İ[š[X][Û‘œ˜[YJ

HOˆ›Û˜Û\ÜÓ\İÙÙÛJ	ÛÜ[‰ËH]ŠJNÂˆBˆ™]\›ÂˆBˆYˆ
HOOH	Û^[İ]	ÊH›^[İ]HÂˆYˆ
HOOH	ÜÚ[šÛYIÊHœØÜ™Y[ˆH	ÚÛYIÎÂˆYˆ
HOOH	ÛÜ[˜ÛÛ	ÊHÂˆ˜ÚYHÂˆœØÜ™Y[ˆH	Ù]Z[	ÎÂˆœÛÜH	ÛX[X[	ÎÂˆBˆYˆ
HOOH	Û™]ØÛÛ	ÊHÂˆ˜ÛÛXİ[ÛŠ
NÂˆ™]\›ÂˆBˆYˆ
HOOH	ØYÛÛ	ÊHÂˆ›Ü[”XÚÙ\Š	ØÛÛXİ[Û‰ËÈK™Ø[Y\ÊNÂˆ™]\›ÂˆBˆYˆ
HOOH	Ü™[˜[YXÛÛ	ÊHÂˆ˜ÛÛXİ[ÛŠÊNÂˆ™]\›ÂˆBˆYˆ
HOOH	ØÛÛY[IÊHÂˆ]HHŒYX[ÙÊˆÏ‰Ù\ØÊÈK›˜[YJ_OÚÏ]Ûˆ]K\™[˜[YO”™[˜[YOØ]Û]Ûˆ]KY[]Hİ[OH˜ÛÛÜˆÙÌŒˆ‘[]HÛÛXİ[ÛØ]Û]Ûˆ]KXØ[˜Ù[Ø[˜Ù[Ø]Û˜ˆ
NÂˆK˜Û\ÜÓ\İ˜Y
	ÜX[ÙÉË	İŒ\	ÊNÂˆK›Û˜ÛXÚÈH
JHOˆÂˆ]ˆH
K\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İ
	Ø]Û‰ÊNÂˆYˆ
XŠH™]\›ÂˆK˜ÛÜÙJ
NÂˆYˆ
‹š\Ğ]šX]J	Ù]K\™[˜[YIÊJH˜ÛÛXİ[ÛŠÊNÂˆYˆ
‹š\Ğ]šX]J	Ù]KY[]IÊJHÂˆ]HŒYX[ÙÊˆ	ÏÏ‘[]HÛÛXİ[ÛÏÚÏ–[İ\ˆØ[Y\È[™™]šY]ÜÈÚ[™[XZ[‹Ü]Ûˆ]KXØ[˜Ù[Ø[˜Ù[Ø]Û]Ûˆ]KY[]Hİ[OH˜˜XÚÙÜ›İ[™ˆØÎ™ŒÎØÛÛÜÚ]H‘[]HÛÛXİ[ÛØ]Û‰Ëˆ
NÂˆ˜Û\ÜÓ\İ˜Y
	ÜX[ÙÉË	İŒ\	ÊNÂˆ›Û˜ÛXÚÈH
JHOˆÂˆ]ˆH
K\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İ
	Ø]Û‰ÊNÂˆYˆ
XŠH™]\›Âˆ˜ÛÜÙJ
NÂˆYˆ
‹š\Ğ]šX]J	Ù]KY[]IÊJHÂˆ˜ÛÛXİ[ÛœÈH˜ÛÛXİ[ÛœË™š[\Š

HOˆšYOOHÈKšY
NÂˆYˆ
œØÛÜHOOHÈKšY
HœØÛÜHH	ÉÎÂˆœØÜ™Y[ˆH	ÚÛYIÎÂˆœØ]™J
NÂˆœ™Yœ™\Ú

NÂˆBˆNÂˆBˆNÂˆ™]\›ÂˆBˆYˆ
HOOH	Ü™[[İ™XÛÛ	È	‰ˆÛÛ™š\›J	Ô™[[İ™H\ÈØ[YHœ›ÛHHÛÛXİ[ÛÉÊJBˆÈK™Ø[Y\ÈHÈK™Ø[Y\Ë™š[\Š
Y
HOˆYOOHŠNÂˆYˆ
HOOH	ØÛÛ˜[šÉÊHÂˆŒÙ[XİYH	ÉÎÂˆœØÛÜHHÈKšYÂˆ˜]šYØ][Û‹œÙXİ[ÛˆH	Ô˜[šÚ[™ÜÉÎÂˆ›[ÙHHˆOOH	Ø[	ÈÈ	Ø[	Èˆ	İY\‰ÎÂˆY\“\İËXˆHˆOOH	Øİ\İÛIÈÈ	Øİ\İÛIÈˆ	Ø]]ÉÎÂˆYˆ
ˆOOH	Øİ\İÛIÊHÂˆY\“\İË™˜YH›™]Ñ˜Y

NÂˆY\“\İË™˜YœÛÛHË‹‹˜ÈK™Ø[Y\×NÂˆY\“\İË™˜Y›˜[YHHÈK›˜[YH
È	ÈY\ˆ\İ	ÎÂˆBˆBˆYˆ
HOOH	ØYİ\İÛIÊHÂˆ›Ü[”XÚÙ\Š	Øİ\İÛIË×KœØÛÜJNÂˆ™]\›ÂˆBˆYˆ
HOOH	ÜXÚÉÊHÂˆY\“\İËœXÚÈKšYÈHY\“\İËœXÚÈKšYËš[˜ÛY\ÊŠBˆÈY\“\İËœXÚÈKšYË™š[\Š

HOˆOOHŠBˆˆË‹‹Y\“\İËœXÚÈKšYË—NÂˆ]HHÚ[™İËœØÜ›ÛNÂˆ]\HØİ[Y[˜Ü™X]Q[[Y[
	Ù]‰ÊNÂˆ\š[›™\’SHœXÚÙ\Š
NÂˆ›Ûİœ]Y\TÙ[XİÜS[[Y[Š	Èİœ™\İ[ÉÊHKš[›™\’SBˆ\œ]Y\TÙ[XİÜS[[Y[Š	Èİœ™\İ[ÉÊHKš[›™\’SÂ‚ˆ›Ûİœ]Y\TÙ[XİÜS[[Y[Š	ËŒ\XÚÙ\˜˜\‰ÊHKš[›™\’SBˆ\œ]Y\TÙ[XİÜS[[Y[Š	ËŒ\XÚÙ\˜˜\‰ÊHKš[›™\’SÂˆ›Ûİˆœ]Y\TÙ[XİÜS[[Y[Š	ËŒ\XÚÙ\˜˜\‰ÊHBˆ˜Û\ÜÓ\İÙÙÛJ	İŒŒÜÚİÉËH]Y\“\İËœXÚÈKšYË›[™İ
NÂˆÚ[™İËœØÜ›ÛÊJNÂˆ™]\›ÂˆBˆYˆ
HOOH	ÜXÚØØ[˜Ù[	ÊHY\“\İËœXÚÈH[ÂˆYˆ
HOOH	ÜXÚÙÛ™IÊHÂˆYˆ
Y\“\İËœXÚÈK\HOOH	ØÛÛXİ[Û‰ÊHÈK™Ø[Y\ÈHË‹‹Y\“\İËœXÚÈKšY×NÂˆ[ÙHYˆ
Y\“\İËœXÚÈK\Kœİ\ÕÚ]
	İY\‰ÊJHÂˆ]HY\“\İËœXÚÈK\KœÛXÙJJNÂˆY\“\İËœXÚÈKšYË™›Ü‘XXÚ

Y
HOˆŒ\XÙJY
JNÂˆH[ÙBˆY\“\İË™˜YKœÛÛHÂˆ‹‹›™]ÈÙ]
Ë‹‹Y\“\İË™˜YKœÛÛ‹‹Y\“\İËœXÚÈKšY×JKˆK™š[\Š
Y
HOˆSØš™Xİ˜[Y\ÊY\“\İË™˜YKY\œÊK™›]

Kš[˜ÛY\ÊY
JNÂˆY\“\İËœXÚÈH[ÂˆBˆYˆ
HOOH	Ø\ÜÚYÛ‰ÊHÂˆŒX\ÜÚYÛŠ‹ŠNÂˆ™]\›ÂˆBˆYˆ
HOOH	ÜØ]™[\İ	ÊHÂˆYˆ
]Y\“\İË™˜YK›˜[YKš[J
JHÂˆ[\
	Ó˜[YH[İ\ˆY\ˆ\İš\œİ‰ÊNÂˆ™]\›ÂˆBˆœØ]™YHœØ]™Y™š[\Š

HOˆšYOOHY\“\İË™˜YKšY
NÂˆœØ]™Yœ\Ú
”ÓÓ‹œ\œÙJ”ÓÓ‹œİš[™ÚYJY\“\İË™˜Y
JJNÂˆY\“\İËŒYY][™ÈH˜[ÙNÂˆŒY˜YÈHŒY˜YË™š[\Š

HOˆšYOOHY\“\İË™˜YKšY
NÂˆŒ\\œÚ\İ

NÂˆœØ]™J
NÂˆŒ]Ø\İ
Y\“\İË™˜YKšY
NÂˆBˆYˆ
HOOH	ÙY]\İ	ÊHÂˆY\“\İËŒYY][™ÈH˜[ÙNÂˆY\“\İË™˜YH”ÓÓ‹œ\œÙJ”ÓÓ‹œİš[™ÚYJœØ]™Y™š[™


HOˆšYOOHŠJJNÂˆY\“\İËXˆH	Øİ\İÛIÎÂˆBˆYˆ
HOOH	Ù[\İ	È	‰ˆÛÛ™š\›J	Ñ[]H\ÈY\ˆ\İÉÊJHœØ]™YHœØ]™Y™š[\Š

HOˆšYOOHŠNÂˆYˆ
HOOH	Û™]Û\İ	ÊHÂˆY\“\İË™˜YH›™]Ñ˜Y

NÂˆY\“\İËŒYY][™ÈHYNÂˆBˆœØ]™J
NÂˆœ™Yœ™\Ú

NÂˆKˆYKˆ
NÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	Ú[œ]	Ëˆ
JHOˆÂˆYˆ

K\™Ù]\ÈS[[Y[
KšYOOH	İ›\İ˜[YIÊBˆY\“\İË™˜YK›˜[YHH
K\™Ù]\ÈS[œ][[Y[
K˜[YNÂˆYˆ

K\™Ù]\ÈS[[Y[
KšYOOH	İœÙX\˜Ú	ÊHÂˆœ]Y\HH
K\™Ù]\ÈS[œ][[Y[
K˜[YNÂˆXÚÙ\”›İÜÈH[Âˆ]\HØİ[Y[˜Ü™X]Q[[Y[
	Ù]‰ÊNÂˆ\š[›™\’SHœXÚÙ\Š
NÂˆ›Ûİœ]Y\TÙ[XİÜS[[Y[Š	Èİœ™\İ[ÉÊHKš[›™\’SBˆ\œ]Y\TÙ[XİÜS[[Y[Š	Èİœ™\İ[ÉÊHKš[›™\’SÂˆÛÛœİ[H›Ûİœ]Y\TÙ[XİÜS[[Y[Š	Èİœ™\İ[ÉÊHNÂˆYˆ
]Y\“\İËœXÚÈKœØÛÜJHŒÙX\˜Ú
K\™Ù]\ÈS[œ][[Y[[›İÜÈOˆÂˆXÚÙ\”›İÜÈH›İÜÎÂˆ[š[›™\’SHXÚÙ\•[\Ê›İÜÊH	ÏÛ\ÜÏH›]]Y“›ÈX]Ú[™ÈØ[Y\È›İ[™Ü‰ÎÂˆYˆ
›İÜË›[™İ
H[š[œÙ\Y˜XÙ[S
	Ø™Y›Ü™Y[™	Ë	Ï]ˆİ[OH™ÜšYXÛÛ[[ŒKËLH‰È
ÈLĞÜ™Y]

H
È	ÏÙ]‰ÊNÂˆJNÂˆBˆKˆYKˆ
NÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	ØÚ[™ÙIËˆ
JHOˆÂˆ]ÈH
K\™Ù]\ÈS[[Y[
K™]\Ù]œÙ[XİÂˆYˆ
ZÊH™]\›ÂˆYˆ
ÈOOH	ÜØÛÜIÊHœØÛÜHH
K\™Ù]\ÈS[œ][[Y[
K˜[YNÂˆYˆ
ÈOOH	ØØ]YÛÜIÊH˜Ø]YÛÜHH
K\™Ù]\ÈS[œ][[Y[
K˜[YNÂˆYˆ
ÈOOH	ÜÛÜ	ÊHœÛÜH
K\™Ù]\ÈS[œ][[Y[
K˜[YNÂˆœ™Yœ™\Ú

NÂˆKˆYKˆ
NÂˆY\“\İËŒYY][™ÈHYNÂˆ›Ûİ˜Y]™[\İ[™\Š	ÚÙ^YİÛ‰Ë
JHOˆÂˆYˆ

K\™Ù]\ÈS[[Y[
KšYOOH	İ›\İ˜[YIÈ	‰ˆKšÙ^HOOH	Ñ[\‰ÊHÂˆKœ™]™[Y˜][

NÂˆ›Ûİœ]Y\TÙ[XİÜS[[Y[Š	ÖÙ]K]H]XÛÛ™š\›H—IÊOË˜ÛXÚÊ
NÂˆBˆJNÂˆÚ[™İË˜Y]™[\İ[™\Š	ÜØÜ›Û	ËŒ\ØÜ›ÛÈ\ÜÚ]™NˆYHJNÂˆ™]È]]][Û“ØœÙ\™\Š

HOˆŒ\ØÜ›Û

JK›ØœÙ\™J›ÛİÈÚ[\İˆYHJNÂˆÛÛİ[HŒXÛİ[

NÂˆÚ[™İË˜Y]™[\İ[™\Š	Ü™\Ú^™IË

HOˆÂˆYˆ
ÛÛİ[OOHŒXÛİ[

JHÂˆÛÛİ[HŒXÛİ[

NÂˆYˆ
›Ûİœ]Y\TÙ[XİÜS[[Y[Š	Ë™\Ü^IÊJHœ™Yœ™\Ú

NÂˆBˆJNÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	İİXÚİ\	Ëˆ
JHOˆÂˆYˆ
KİXÚ\Ë›[™İOOHJHÂˆ]HK˜Ú[™ÙYİXÚ\ÖÌNÂˆŒœİ\
K˜ÛY[˜ÛY[KšY[YšY\‹YJNÂˆBˆKˆÈ\ÜÚ]™NˆYHKˆ
NÂˆÚ[™İË˜Y]™[\İ[™\Šˆ	İİXÚ[İ™IËˆ
JHOˆÂˆ]HšÛÂˆYˆ
ZËİXÚ
H™]\›Âˆ]HË‹‹™K˜Ú[™ÙYİXÚ\×K™š[™


HOˆšY[YšY\ˆOOHœY
NÂˆYˆ

HŒ›[İ™JK˜ÛY[˜ÛY[JNÂˆKˆÈ\ÜÚ]™Nˆ˜[ÙHKˆ
NÂˆÚ[™İË˜Y]™[\İ[™\Šˆ	İİXÚ[™	Ëˆ
JHOˆÂˆYˆ
šÛËİXÚ	‰ˆË‹‹™K˜Ú[™ÙYİXÚ\×KœÛÛYJ

HOˆšY[YšY\ˆOOHšÛKœY
JHÂˆYˆ
šÛ™ÚÜİ	‰ˆK˜Ø[˜Ù[X›JHKœ™]™[Y˜][

NÂˆŒ™[™

NÂˆBˆKˆÈ\ÜÚ]™Nˆ˜[ÙHKˆ
NÂˆÚ[™İË˜Y]™[\İ[™\Š	İİXÚØ[˜Ù[	Ë

HOˆÂˆYˆ
šÛËİXÚ
HŒ™[™
YJNÂˆJNÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	ÜÚ[\™İÛ‰Ëˆ
JHOˆÂˆYˆ
KœÚ[\•\HOOH	İİXÚ	È	‰ˆK˜]ÛˆOOH
HŒœİ\
KK˜ÛY[K˜ÛY[KKœÚ[\’Y˜[ÙJNÂˆKˆYKˆ
NÂˆÚ[™İË˜Y]™[\İ[™\Šˆ	ÜÚ[\›[İ™IËˆ
JHOˆÂˆYˆ
šÛ	‰ˆ]šÛİXÚ	‰ˆKœÚ[\’YOOHšÛœY
HŒ›[İ™JKK˜ÛY[K˜ÛY[JNÂˆKˆÈ\ÜÚ]™Nˆ˜[ÙHKˆ
NÂˆÚ[™İË˜Y]™[\İ[™\Š	ÜÚ[\\	Ë
JHOˆÂˆYˆ
šÛ	‰ˆ]šÛİXÚ	‰ˆKœÚ[\’YOOHšÛœY
HŒ™[™

NÂˆJNÂˆÚ[™İË˜Y]™[\İ[™\Š	ÜÚ[\˜Ø[˜Ù[	Ë
JHOˆÂˆYˆ
šÛ	‰ˆ]šÛİXÚ
HŒ™[™
YJNÂˆJNÂˆ›Ûİ˜Y]™[\İ[™\Š	ØÛÛ^Y[IË
JHOˆÂˆYˆ

K\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İ
	ÖÙ]K]™˜Y×N››İ
Ù]K]›Û™OH˜˜XÚÛÙÈ—JKÙ]KMMš[™WIÊJHKœ™]™[Y˜][

NÂˆJNÂŸB‚™^Ü[˜İ[ÛˆØYY\‘˜YĞ[™]XÚ[™\œÊ
HÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	İÙÙÛIËˆ
]™[
HOˆÂˆÛÛœİ]Z[ÈH]™[\™Ù]ÂˆYˆ
]Z[È[œİ[˜Ù[ÙˆS]Z[Ñ[[Y[	‰ˆ]Z[Ë˜Û\ÜÓ\İ˜ÛÛZ[œÊ	İŒY˜YÉÊJBˆŒ[Ü[ˆH]Z[Ë›Ü[ÂˆKˆYKˆ
NÂˆŒY˜YÈH™XY™YŠ	Ü^\š[Y\‘˜YÉË×JNÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	ØÚ[™ÙIËˆ
JHOˆÂˆYˆ

K\™Ù]\ÈS[[Y[
Kš\Ğ]šX]J	Ù]K]Œ\ÉÊJBˆÜš]T™YŠ	Ü^\š[˜[Ø^\Õ\ÉË
K\™Ù]\ÈS[œ][[Y[
K˜ÚXÚÙY
NÂˆKˆYKˆ
NÂˆY\“\İËŒ\İ\H	ÉÎÂˆ™]È]]][Û“ØœÙ\™\ŠŒ\ÊK›ØœÙ\™J›ÛİÈÚ[\İˆYHJNÂˆÙ][Y[İ]
ŒÚ[™K
NÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	ØÚ[™ÙIËˆ
JHOˆÂˆYˆ

K\™Ù]\ÈS[[Y[
Kš\Ğ]šX]J	Ù]K]Œ]ÙZYÚÉÊJBˆÜš]T™YŠ	Ü^\š[˜\ÚÕÙZYÚÉË
K\™Ù]\ÈS[œ][[Y[
K˜ÚXÚÙY
NÂˆKˆYKˆ
NÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	ØÛXÚÉËˆ
JHOˆÂˆ]ˆH
K\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İ
	Ø]Û‰ÊNÂˆYˆ
XŠH™]\›ÂˆYˆ
‹™]\Ù]Œ\™\İ[YJHÂˆŒ\™\İ[YJ‹™]\Ù]Œ\™\İ[YJNÂˆ™]\›ÂˆBˆYˆ
‹™]\Ù]ŒY[]H	‰ˆÛÛ™š\›J	Ñ[]H\È˜YÉÊJHÂˆŒY˜YÈHŒY˜YË™š[\Š

HOˆšYOOH‹™]\Ù]ŒY[]JNÂˆŒ\\œÚ\İ

NÂˆœ™Yœ™\Ú

NÂˆBˆKˆYKˆ
NÂˆÚ[™İË˜Y]™[\İ[™\Š	ÜYÙZYIË

HOˆÂˆYˆ
˜]šYØ][Û‹œYÙHOOH	ÜÙXİ[Û‰È	‰ˆ˜]šYØ][Û‹œÙXİ[ÛˆOOH	Ô˜[šÚ[™ÜÉÈ	‰ˆY\“\İËXˆOOH	Øİ\İÛIÊBˆŒ\İ\Ú

NÂˆJNÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	ØÛXÚÉËˆ
JHOˆÂˆ]›İÈH
K\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İS[[Y[Š	ÖÙ]K\[\İIÊNÂˆYˆ
›İÈ	‰ˆJK\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İ
	Ø]Û‰ÊJHÂˆKœİÜ[[YYX]T›ÜYØ][ÛŠ
NÂˆŒ]šY]Ê›İË™]\Ù]œ\İJNÂˆBˆKˆYKˆ
NÂˆ›Ûİ˜Y]™[\İ[™\Š	ÚÙ^YİÛ‰Ë
JHOˆÂˆYˆ

K\™Ù]\ÈS[[Y[
K›X]Ú\Ê	ÖÙ]K\[\İIÊH	‰ˆÉÑ[\‰Ë	È	×Kš[˜ÛY\ÊKšÙ^JJHÂˆKœ™]™[Y˜][

NÂˆŒ]šY]Ê
K\™Ù]\ÈS[[Y[
K™]\Ù]œ\İJNÂˆBˆJNÂŸB‚™^Ü[˜İ[Ûˆ]XÚ›Ø][™ÕY\Xİ[ÛœÊ
HÂˆ
[˜İ[Ûˆ

HÂˆ[˜İ[ÛˆŞ[˜Ñ›Ø]

HÂˆ]Ûİ\˜ÙHH›Ûİœ]Y\TÙ[XİÜS[[Y[Š	ËŒXZÙ\‰ÊKˆ˜\ˆHØİ[Y[œ]Y\TÙ[XİÜS[[Y[Š	ËœŒÌY›Ø]	ÊNÂˆYˆ
ˆ\Ûİ\˜ÙHˆ˜]šYØ][Û‹œYÙHOOH	ÜÙXİ[Û‰Èˆ˜]šYØ][Û‹œÙXİ[ÛˆOOH	Ô˜[šÚ[™ÜÉÈˆ›[ÙHOOH	İY\‰ÈˆY\“\İËXˆOOH	Ø]]ÉÈˆY\“\İËœXÚÂˆ
HÂˆ˜\Ëœ™[[İ™J
NÂˆ™]\›ÂˆBˆYˆ
X˜\ŠHÂˆ˜\ˆHØİ[Y[˜Ü™X]Q[[Y[
	Ù]‰ÊNÂˆ˜\‹˜Û\ÜÓ˜[YHH	ÜŒÌY›Ø]	ÎÂˆ˜\‹š[›™\’SBˆ	Ï]ÛˆÛ\ÜÏHœŒÌ\Ú\™Hİ™ÈšY]Ğ›ŞHŒˆÚYHŒŒˆˆZYÚHŒŒˆˆš[H››Û™Hˆİ›ÚÙOH˜İ\œ™[ÛÛÜˆˆİ›ÚÙK]ÚYHŒˆˆİ›ÚÙK[[™XØ\Hœ›İ[™ˆİ›ÚÙK[[™Z›Ú[Hœ›İ[™Ú\˜ÛHŞHŒNˆŞOHHˆHŒÈ‹ÏÚ\˜ÛHŞHˆˆŞOHŒLˆˆHŒÈ‹ÏÚ\˜ÛHŞHŒNˆŞOHŒNHˆHŒÈ‹Ï]H›NHLH‹MKMˆˆˆ‹ÏÜİ™Ï”Ú\™OØ]Û]ÛˆÛ\ÜÏHŒXZÙ\ˆØ]Û‰ÎÂˆØİ[Y[˜›ÙK˜\[™
˜\ŠNÂˆ˜\‹œ]Y\TÙ[XİÜS[[Y[Š	ËœŒÌ\Ú\™IÊHK›Û˜ÛXÚÈH

HOˆÂˆ]Ø]™YHœØ]™Y™š[™


HOˆšYOOHŒÙ[XİY
NÂˆ]HØ]™YÂˆ˜[YNˆŒ]H	Ó^H™]šY]ÙYØ[Y\ÈY\ˆ\İ	ËˆY\œÎˆØš™Xİ™œ›ÛQ[šY\ÊˆØš™XİšÙ^\Ê˜ÛÛÜœÊK›X\


HOˆÂˆˆœ˜[šÑ]J
Bˆ™š[\Š

HOˆY\ŠœØÛÜ™JHOOH
Bˆ›X\


HOˆšY
KˆJKˆ
KˆNÂˆŒY^Ü
YJNÂˆNÂˆ˜\‹œ]Y\TÙ[XİÜS[[Y[Š	ËŒXZÙ\‰ÊHK›Û˜ÛXÚÈH

HO‚ˆ›Ûİœ]Y\TÙ[XİÜS[[Y[Š	ËŒXZÙ\‰ÊOË˜ÛXÚÊ
NÂˆBˆ]XZÙ\ˆH˜\‹œ]Y\TÙ[XİÜS[[Y[Š	ËŒXZÙ\‰ÊNÂˆYˆ
XZÙ\ˆKš[›™\’SOOHÛİ\˜ÙKš[›™\’S
HXZÙ\ˆKš[›™\’SHÛİ\˜ÙKš[›™\’SÂˆXZÙ\ˆK˜Û\ÜÓ\İÙÙÛJ	İŒ\™\İ[YIËÛİ\˜ÙK˜Û\ÜÓ\İ˜ÛÛZ[œÊ	İŒ\™\İ[YIÊJNÂˆXZÙ\ˆK˜Û\ÜÓ\İÙÙÛJ	ÜÚ[™IËÛİ\˜ÙK˜Û\ÜÓ\İ˜ÛÛZ[œÊ	ÜÚ[™IÊJNÂˆYˆ
\Ûİ\˜ÙK˜Û\ÜÓ\İ˜ÛÛZ[œÊ	ÜŒÌ\Ûİ\˜ÙIÊJHÛİ\˜ÙK˜Û\ÜÓ\İ˜Y
	ÜŒÌ\Ûİ\˜ÙIÊNÂˆBˆ™]È]]][Û“ØœÙ\™\ŠŞ[˜Ñ›Ø]
K›ØœÙ\™J›ÛİÂˆÚ[\İˆYKˆİX™YNˆYKˆ]šX]\ÎˆYKˆ]šX]Qš[\ˆÉØÛ\ÜÉ×KˆJNÂˆŞ[˜Ñ›Ø]

NÂˆ›Ûİ˜Y]™[\İ[™\Šˆ	ØÛXÚÉËˆ
JHOˆÂˆYˆ
JK\™Ù]\ÈS[[Y[
K˜ÛÜÙ\İS[[Y[Š	ÖÙ]K\ŒÌOH˜ÛX\ˆ—IÊJH™]\›ÂˆKœİÜ[[YYX]T›ÜYØ][ÛŠ
NÂˆYˆ
]Y\“\İË™˜Y
H™]\›Âˆ]YHY\“\İË™˜YšYÂˆ]HŒYX[ÙÊˆ	Ï]ˆÛ\ÜÏHœŒÌX[\¸¦¨Ù]Ï‘\ØØ\™Y\ˆ\İÏÚÏ\™H[İHİ\™H[İHØ[È[]H\È˜YÈ\ÈØ[››İ™H[™Û™KÜ]ˆÛ\ÜÏHŒ˜]ÛœÈ]Ûˆ]KXØ[˜Ù[Ø[˜Ù[Ø]Û]ÛˆÛ\ÜÏHœŒÌ\™Yˆ]KXÛX\‘[]H˜YØ]ÛÙ]‰Ëˆ
NÂˆ˜Û\ÜÓ\İ˜Y
	ÜŒÌXÛX\‘X[ÙÉÊNÂˆœ]Y\TÙ[XİÜS[[Y[Š	ÖÙ]KXØ[˜Ù[IÊHK›Û˜ÛXÚÈH

HOˆ˜ÛÜÙJ
NÂˆœ]Y\TÙ[XİÜS[[Y[Š	ÖÙ]KXÛX\—IÊHK›Û˜ÛXÚÈH

HOˆÂˆYˆ
Y\“\İË™˜YËšYOOHY
HÂˆŒY˜YÈHŒY˜YË™š[\Š

HOˆšYOOHY
NÂˆœØ]™YHœØ]™Y™š[\Š

HOˆšYOOHY
NÂˆY\“\İË™˜YH[ÂˆŒ\\œÚ\İ

NÂˆœØ]™J
NÂˆ˜ÛÜÙJ
NÂˆY\“\İËXˆH	Ø]]ÉÎÂˆŒÙ[XİYH	ÉÎÂˆŒ˜[œÚ][ÛŠ
NÂˆŒÌ‘\ØØ\™Y

NÂˆH[ÙH˜ÛÜÙJ
NÂˆNÂˆKˆYKˆ
NÂˆJJ
NÂŸB