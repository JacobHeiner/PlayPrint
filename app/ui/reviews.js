import { categoryIcons } from '../domain/popular-sort.js';
import { hslRGB } from '../domain/color.js';
import { activeKeys, balanced, bonus, calc, calculatedScore, colors, descriptions, displayEarned, displayGroups, displayMax, groups, labels, name, normalize, num, personalAdjustment, score, tier, val as reviewRating, } from '../domain/scoring.js';
import { catalog, gameKey } from '../services/catalog.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { readPref, writePref } from '../services/preferences.js';
import { navigation } from '../state/navigation.js';
import { combined, reviewLibrary } from '../state/review-library.js';
import { blank, detailView, groupReady, key, openDetail, reviewSession, set, visitGroup, } from '../state/review-session.js';
import { cleanRich, esc, pp644date, root, v61dialog } from './dom.js';
import { pp679History } from './feed.js';
import { ico, pp633Icon, pp633Star, ppIcon, ppMissingKeys } from './icons.js';
import { journalState, pp64entries } from './journal.js';
import { favorites, prioritySliders, priorityWheel } from './settings.js';
import { ppMissing, render, sectionPage } from './shell.js';
import { tierLists, v624name, v624transition, v6newDraft } from './tier-lists.js';
export const reviewView = { displayed: null, previousPrimaryIndex: null, reviewScroll: 0 };
function val(key, review = reviewSession.d) {
    return reviewRating(key, review);
}
let frame = 0;
export const fmt = (x) => (num(x) ? String(Math.round(x)) : 'Â·');
export function track(v, c, h = 14) {
    return `<div class="track" style="height:${h}px"><div class="fill" style="width:${Math.max(0, Math.min(100, v))}%;background:${c}"></div></div>`;
}
let compactState = false;
const subCompact = false;
export function bars(anim = '') {
    let s = calc(reviewSession.d), html = reviewSession.d.deep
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
export const btn = (a, t, cl = 'plain', disabled = false) => `<button ${reviewSession.stage === 'group' && reviewSession.g < 2 && t.startsWith('Continue to ') ? `style="background:${groups[reviewSession.g + 1].color};color:white"` : ''} class="${cl}" data-a="${a}" ${disabled ? 'disabled' : ''}>${t}</button>`;
export function rating(k) {
    let v = val(k), b = reviewSession.d.awards[k] || 0;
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
    let a = combined([...reviewLibrary.library.filter((x) => x.id !== reviewSession.d.id), reviewSession.d]), i = a.findIndex((x) => x.id === gameKey(reviewSession.d));
    return `<div class="ranking"><div class="row"><strong>Personal ranking</strong><strong>#${i + 1} of ${a.length}</strong></div>${a
        .slice(Math.max(0, i - 1), i + 2)
        .map((x) => `<div class="row rankrow ${x.id === gameKey(reviewSession.d) ? 'current' : ''}"><span>${a.indexOf(x) + 1}. ${gameTitle(x.id, x.name || 'Current game')}</span><strong>${fmt(x.score)}</strong></div>`)
        .join('')}</div>`;
}
export function written(x) {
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
        .join('')}<button class="tag ppBook" data-a="journal" aria-label="Play Journal" aria-expanded="${journalState.journalOpen}">${ppIcon('book')}</button></div><div id="journalHost">${journalState.journalOpen ? journalView() : ''}</div><div id="richEditor" class="richEditor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Written review">${written(reviewSession.d)}</div>${btn('submitreview', 'Submit Review', 'primary')}${btn('draft', 'Save Draft')}${btn('discarddraft', 'Discard draft')}</div>`;
}
export function saveDraft() {
    if (reviewSession.stage === 'summary' || reviewSession.stage === 'select' || !reviewSession.d.name)
        return;
    writePref('playprint.draft.v1', { d: reviewSession.d, stage: reviewSession.stage, g: reviewSession.g });
}
export function tracker() {
    return `<div class="bonusTracker" aria-label="${bonus(reviewSession.d)} of ${!reviewSession.d.deep && reviewSession.d.ppNewFlow ? 2 : Math.min(2, activeKeys(reviewSession.d).filter((k) => val(k) === 5).length)} bonus points used">Bonus Points<div>${Array.from({
        length: !reviewSession.d.deep && reviewSession.d.ppNewFlow
            ? 2
            : Math.min(2, activeKeys(reviewSession.d).filter((k) => val(k) === 5).length),
    }, (_, i) => i)
        .map((i) => `<span data-star-slot="${i}" class="${i < bonus(reviewSession.d) ? 'used' : ''}">${i < bonus(reviewSession.d) ? 'â˜…' : 'â˜†'}</span>`)
        .join('')}</div></div>`;
}
export function flyStar(rect) {
    let t = root.querySelector(`[data-star-slot="${bonus(reviewSession.d) - 1}"]`);
    if (!t || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    let r = t.getBoundingClientRect(), e = document.createElement('span');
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
    let a = e.animate([
        { transform: 'translate(0,0) scale(1.2)' },
        {
            transform: `translate(${r.left + r.width / 2 - rect.left - rect.width / 2}px,${r.top + r.height / 2 - rect.top - rect.height / 2}px) scale(.8)`,
        },
    ], { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)' });
    a.onfinish = () => {
        e.remove();
        if (t.isConnected) {
            t.textContent = 'â˜…';
            t.classList.add('used', 'landing');
        }
    };
}
export function reviewRing(x, publicPoints = null, publicScore) {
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
    let value = score(reviewSession.d), chart = reviewRing(reviewSession.d);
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
    return `<section class="panel ppPersonalScore ppCalculating enter" role="status"><div class="eyebrow">PLAYPRINT</div><h2>Calculating your score.</h2><div class="ppScoreCube" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div></section>`;
}
export function ringReveal() {
    let el = root.querySelector('.finalchart svg');
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    let t0 = performance.now() + 350;
    function tick(t) {
        if (!el.isConnected)
            return;
        let f = Math.max(0, Math.min(1, (t - t0) / 1000)), a = 360 * (f * f * (3 - 2 * f));
        el.style.maskImage = `conic-gradient(black ${a}deg,transparent ${a}deg)`;
        if (f < 1)
            requestAnimationFrame(tick);
        else
            el.style.maskImage = 'none';
    }
    requestAnimationFrame(tick);
}
export function finalCount() {
    ringReveal();
    let el = root.querySelector('#finalscore'), target = score(reviewSession.d);
    if (!el || target === null || matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    let start = performance.now();
    function tick(t) {
        if (!el.isConnected)
            return;
        let f = Math.min(1, (t - start) / 850);
        el.textContent = fmt(target * (1 - (1 - f) ** 3));
        if (f < 1)
            requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}
export const expandedReviews = new Set();
function pp632History(x) {
    return reviewLibrary.library.filter((r) => gameKey(r) === gameKey(x)).sort((a, b) => a.saved - b.saved);
}
export function pp632Discarded() {
    let q = v61dialog('<h3>Draft deleted!</h3><p>Would you like to start from scratch or return to your tier lists?</p><button data-start>Start from Scratch</button><button data-cancel>Return to Tier Lists</button>');
    q.querySelector('[data-start]').onclick = () => {
        q.close();
        tierLists.v6draft = v6newDraft();
        tierLists.v6tab = 'custom';
        tierLists.v61editing = false;
        v624transition();
        v624name();
    };
    q.querySelector('[data-cancel]').onclick = () => q.close();
}
export function savedReviewPage() {
    let x = reviewLibrary.library.find((r) => r.id === navigation.selectedReview);
    if (!x)
        return sectionPage('Reviews', lib());
    let h = pp632History(x), i = h.indexOf(x), points = h.map((r, j) => [35 + (j * 260) / Math.max(1, h.length - 1), 110 - (score(r) * 100) / 102]);
    return `<div class="profileview profileScreen pp632review"><div class="sectionhead"><button class="profileback" data-reviewback aria-label="Back to reviews">${ico('Back')}</button><diw×Ý8¶‰žËkºwµç^Ý˜ÛÛXÝ[ÛœË›X\

ËJHOˆ]ˆÛ\ÜÏHœ›ÝÈÝ›Û™Ï‰Ù\ØÊË›˜[YJ_OÜÝ›Û™Ï]Ûˆ]KXœ›ÝÜÙOH‰Ú_H”Ù[XÝØ[Y\ÏØ]Û]Ûˆ]KX[H‰Ú_H’[\Ü[Ø]ÛÙ]˜
Kš›Ú[Š	ÉÊH	Ï“›ÈØ[YTÚ[ˆÛÛXÝ[ÛœÈY]Ü‰ßO]Ûˆ]KXÛÜÙOØ[˜Ù[Ø]Û˜
NÂˆË›Û˜ÛXÚÈH
JHOˆÂˆ]ˆHK\™Ù]˜ÛÜÙ\Ý
	Ø]Û‰ÊNÂˆYˆ
XŠBˆ™]\›ŽÂˆYˆ
‹š\Ð]šX]J	Ù]KXÛÜÙIÊJBˆ™]\›ˆË˜ÛÜÙJ
NÂˆ]ÈH˜ÛÛXÝ[ÛœÖÊÊ‹™]\Ù]˜œ›ÝÜÙHÏÈ‹™]\Ù]˜[
WNÂˆYˆ
XÊBˆ™]\›ŽÂˆY\“\ÝËœXÚËœØÛÜHHËšYÂˆYˆ
‹™]\Ù]˜[OOH[™Yš[™Y
BˆY\“\ÝËœXÚËšYÈHË‹‹›™]ÈÙ]
Ë‹‹Y\“\ÝËœXÚËšYË‹‹˜Ë™Ø[Y\×JWNÂˆË˜ÛÜÙJ
NÂˆœ™Yœ™\Ú

NÂˆNÂˆBˆKYJNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ØÛXÚÉË
JHOˆÂˆ]ˆHK\™Ù]˜ÛÜÙ\Ý
	ÖÙ]K]—IÊNÂˆYˆ
XŠBˆ™]\›ŽÂˆKœÝÜ[[YYX]T›ÜYØ][ÛŠ
NÂˆYˆ
œÝ\™\ÜÊHÂˆœÝ\™\ÜÈH˜[ÙNÂˆ™]\›ŽÂˆBˆ]ØK‹‹œ™\ÝHH‹™]\Ù]‹œÜ]
	Î‰ÊKˆH™\Ýš›Ú[Š	Î‰ÊKÈH˜ÛÛ
˜ÚY
NÂˆYˆ
HOOH	ØYY\‰ÊHÂˆ›Ü[”XÚÙ\Š	ÝY\Ž‰È
È‹×KœØÛÜJNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	Ý]YY]	ÊHÂˆY\“\ÝËŒYY][™ÈHYNÂˆœ™Yœ™\Ú

NÂˆ›ÛÝœ]Y\žTÙ[XÝÜŠ	ÈÝ›\Ý˜[YIÊOË™›ØÝ\Ê
NÂˆ™]\›ŽÂˆBˆYˆ
HOOH	Ý]XÛÛ™š\›IÊHÂˆYˆ
Y\“\ÝË™˜Y›˜[YKš[J
JHÂˆY\“\ÝËŒYY][™ÈH˜[ÙNÂˆœ™Yœ™\Ú

NÂˆBˆ™]\›ŽÂˆBˆYˆ
HOOH	ÝšY]Û\Ý	ÊHÂˆŒ]šY]ÊŠNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	Û\ÝY[IÊHÂˆŒ[Y[JŠNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	Ù^Ü	ÊHÂˆŒY^Ü
ŠNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	Ú[\	ÊHÂˆØÝ[Y[™Ù][[Y[žRY
	ÝY\‰È
ÈŠOËœØÜ›Û[ÕšY]ÊÂˆ™Z]š[ÜŽˆX]ÚYYXJ	Ê™Y™\œË\™YXÙY[[Ý[ÛŽˆ™YXÙJIÊK›X]Ú\ÈÈ	Ø]]ÉÈˆ	ÜÛ[ÛÝ	ËˆJNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	Û[ÙIÊBˆ›[ÙHHŽÂˆYˆ
HOOH	ÝX‰ÊHÂˆY\“\ÝËXˆHŽÂˆYˆ
ˆOOH	ØÝ\ÝÛIÈ	‰ˆ]Y\“\ÝË™˜Y
BˆY\“\ÝË™˜YH›™]Ñ˜Y

NÂˆBˆYˆ
HOOH	ÜØÛÜIÊHÂˆ]ÛHH]œØÛÜNÂˆœØÛÜHHŽÂˆœØ]™J
NÂˆœ™Yœ™\Ú

NÂˆ]›ÛH›ÛÝœ]Y\žTÙ[XÝÜŠ	ËŒœØÛÜY›Û	ÊNÂˆYˆ
›Û	‰ˆÛOOHH]ŠHÂˆ›Û˜Û\ÜÓ\ÝÙÙÛJ	ÛÜ[‰ËÛ
NÂˆ›Û™Ù]›Ý[™[™ÐÛY[™XÝ

NÂˆ™\]Y\Ý[š[X][Û‘œ˜[YJ

HOˆ›Û˜Û\ÜÓ\ÝÙÙÛJ	ÛÜ[‰ËH]ŠJNÂˆBˆ™]\›ŽÂˆBˆYˆ
HOOH	Û^[Ý]	ÊBˆ›^[Ý]HŽÂˆYˆ
HOOH	ÜÚ[šÛYIÊBˆœØÜ™Y[ˆH	ÚÛYIÎÂˆYˆ
HOOH	ÛÜ[˜ÛÛ	ÊHÂˆ˜ÚYHŽÂˆœØÜ™Y[ˆH	Ù]Z[	ÎÂˆœÛÜH	ÛX[X[	ÎÂˆBˆYˆ
HOOH	Û™]ØÛÛ	ÊHÂˆ˜ÛÛXÝ[ÛŠ
NÂˆ™]\›ŽÂˆBˆYˆ
HOOH	ØYÛÛ	ÊHÂˆ›Ü[”XÚÙ\Š	ØÛÛXÝ[Û‰ËË™Ø[Y\ÊNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	Ü™[˜[YXÛÛ	ÊHÂˆ˜ÛÛXÝ[ÛŠÊNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	ØÛÛY[IÊHÂˆ]HHŒYX[ÙÊÏ‰Ù\ØÊË›˜[YJ_OÚÏ]Ûˆ]K\™[˜[YO”™[˜[YOØ]Û]Ûˆ]KY[]HÝ[OH˜ÛÛÜŽˆÙÌŒˆ‘[]HÛÛXÝ[ÛØ]Û]Ûˆ]KXØ[˜Ù[Ø[˜Ù[Ø]Û˜
NÂˆK˜Û\ÜÓ\Ý˜Y
	ÜX[ÙÉË	ÝŒ\	ÊNÂˆK›Û˜ÛXÚÈH
JHOˆÂˆ]ˆHK\™Ù]˜ÛÜÙ\Ý
	Ø]Û‰ÊNÂˆYˆ
XŠBˆ™]\›ŽÂˆK˜ÛÜÙJ
NÂˆYˆ
‹š\Ð]šX]J	Ù]K\™[˜[YIÊJBˆ˜ÛÛXÝ[ÛŠÊNÂˆYˆ
‹š\Ð]šX]J	Ù]KY[]IÊJHÂˆ]HŒYX[ÙÊ	ÏÏ‘[]HÛÛXÝ[ÛÏÚÏ–[Ý\ˆØ[Y\È[™™]šY]ÜÈÚ[™[XZ[‹Ü]Ûˆ]KXØ[˜Ù[Ø[˜Ù[Ø]Û]Ûˆ]KY[]HÝ[OH˜˜XÚÙÜ›Ý[™ˆØÎ™ŒÎØÛÛÜŽÚ]H‘[]HÛÛXÝ[ÛØ]Û‰ÊNÂˆ˜Û\ÜÓ\Ý˜Y
	ÜX[ÙÉË	ÝŒ\	ÊNÂˆ›Û˜ÛXÚÈH
JHOˆÂˆ]ˆHK\™Ù]˜ÛÜÙ\Ý
	Ø]Û‰ÊNÂˆYˆ
XŠBˆ™]\›ŽÂˆ˜ÛÜÙJ
NÂˆYˆ
‹š\Ð]šX]J	Ù]KY[]IÊJHÂˆ˜ÛÛXÝ[ÛœÈH˜ÛÛXÝ[ÛœË™š[\Š

HOˆšYOOHËšY
NÂˆYˆ
œØÛÜHOOHËšY
BˆœØÛÜHH	ÉÎÂˆœØÜ™Y[ˆH	ÚÛYIÎÂˆœØ]™J
NÂˆœ™Yœ™\Ú

NÂˆBˆNÂˆBˆNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	Ü™[[Ý™XÛÛ	È	‰ˆÛÛ™š\›J	Ô™[[Ý™H\ÈØ[YHœ›ÛHHÛÛXÝ[ÛÉÊJBˆË™Ø[Y\ÈHË™Ø[Y\Ë™š[\Š
Y
HOˆYOOHŠNÂˆYˆ
HOOH	ØÛÛ˜[šÉÊHÂˆŒÙ[XÝYH	ÉÎÂˆœØÛÜHHËšYÂˆ˜]šYØ][Û‹œÙXÝ[ÛˆH	Ô˜[šÚ[™ÜÉÎÂˆ›[ÙHHˆOOH	Ø[	ÈÈ	Ø[	Èˆ	ÝY\‰ÎÂˆY\“\ÝËXˆHˆOOH	ØÝ\ÝÛIÈÈ	ØÝ\ÝÛIÈˆ	Ø]]ÉÎÂˆYˆ
ˆOOH	ØÝ\ÝÛIÊHÂˆY\“\ÝË™˜YH›™]Ñ˜Y

NÂˆY\“\ÝË™˜YœÛÛHË‹‹˜Ë™Ø[Y\×NÂˆY\“\ÝË™˜Y›˜[YHHË›˜[YH
È	ÈY\ˆ\Ý	ÎÂˆBˆBˆYˆ
HOOH	ØYÝ\ÝÛIÊHÂˆ›Ü[”XÚÙ\Š	ØÝ\ÝÛIË×KœØÛÜJNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	ÜXÚÉÊHÂˆY\“\ÝËœXÚËšYÈHY\“\ÝËœXÚËšYËš[˜ÛY\ÊŠBˆÈY\“\ÝËœXÚËšYË™š[\Š

HOˆOOHŠBˆˆË‹‹Y\“\ÝËœXÚËšYË—NÂˆ]HHÚ[™ÝËœØÜ›ÛNÂˆ]\HØÝ[Y[˜Ü™X]Q[[Y[
	Ù]‰ÊNÂˆ\š[›™\’SHœXÚÙ\Š
NÂˆ›ÛÝœ]Y\žTÙ[XÝÜŠ	ÈÝœ™\Ý[ÉÊKš[›™\’SBˆ\œ]Y\žTÙ[XÝÜŠ	ÈÝœ™\Ý[ÉÊKš[›™\’SÂˆ›ÛÝœ]Y\žTÙ[XÝÜŠ	ËŒ\XÚÙ\˜˜\‰ÊKš[›™\’SBˆ\œ]Y\žTÙ[XÝÜŠ	ËŒ\XÚÙ\˜˜\‰ÊKš[›™\’SÂˆ›ÛÝˆœ]Y\žTÙ[XÝÜŠ	ËŒ\XÚÙ\˜˜\‰ÊBˆ˜Û\ÜÓ\ÝÙÙÛJ	ÝŒŒÜÚÝÉËH]Y\“\ÝËœXÚËšYË›[™Ý
NÂˆÚ[™ÝËœØÜ›ÛÊJNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	ÜXÚØØ[˜Ù[	ÊBˆY\“\ÝËœXÚÈH[ÂˆYˆ
HOOH	ÜXÚÙÛ™IÊHÂˆYˆ
Y\“\ÝËœXÚË\HOOH	ØÛÛXÝ[Û‰ÊBˆË™Ø[Y\ÈHË‹‹Y\“\ÝËœXÚËšY×NÂˆ[ÙHYˆ
Y\“\ÝËœXÚË\KœÝ\ÕÚ]
	ÝY\Ž‰ÊJHÂˆ]HY\“\ÝËœXÚË\KœÛXÙJJNÂˆY\“\ÝËœXÚËšYË™›Ü‘XXÚ

Y
HOˆŒ\XÙJY
JNÂˆBˆ[ÙBˆY\“\ÝË™˜YœÛÛHÂˆ‹‹›™]ÈÙ]
Ë‹‹Y\“\ÝË™˜YœÛÛ‹‹Y\“\ÝËœXÚËšY×JKˆK™š[\Š
Y
HOˆSØš™XÝ˜[Y\ÊY\“\ÝË™˜YY\œÊK™›]

Kš[˜ÛY\ÊY
JNÂˆY\“\ÝËœXÚÈH[ÂˆBˆYˆ
HOOH	Ø\ÜÚYÛ‰ÊHÂˆŒX\ÜÚYÛŠ‹ŠNÂˆ™]\›ŽÂˆBˆYˆ
HOOH	ÜØ]™[\Ý	ÊHÂˆYˆ
]Y\“\ÝË™˜Y›˜[YKš[J
JHÂˆ[\
	Ó˜[YH[Ý\ˆY\ˆ\Ýš\œÝ‰ÊNÂˆ™]\›ŽÂˆBˆœØ]™YHœØ]™Y™š[\Š

HOˆšYOOHY\“\ÝË™˜YšY
NÂˆœØ]™Yœ\Ú
”ÓÓ‹œ\œÙJ”ÓÓ‹œÝš[™ÚYžJY\“\ÝË™˜Y
JJNÂˆY\“\ÝËŒYY][™ÈH˜[ÙNÂˆŒY˜YÈHŒY˜YË™š[\Š

HOˆšYOOHY\“\ÝË™˜YšY
NÂˆŒ\\œÚ\Ý

NÂˆœØ]™J
NÂˆŒ]Ø\Ý
Y\“\ÝË™˜YšY
NÂˆBˆYˆ
HOOH	ÙY]\Ý	ÊHÂˆY\“\ÝËŒYY][™ÈH˜[ÙNÂˆY\“\ÝË™˜YH”ÓÓ‹œ\œÙJ”ÓÓ‹œÝš[™ÚYžJœØ]™Y™š[™


HOˆšYOOHŠJJNÂˆY\“\ÝËXˆH	ØÝ\ÝÛIÎÂˆBˆYˆ
HOOH	Ù[\Ý	È	‰ˆÛÛ™š\›J	Ñ[]H\ÈY\ˆ\ÝÉÊJBˆœØ]™YHœØ]™Y™š[\Š

HOˆšYOOHŠNÂˆYˆ
HOOH	Û™]Û\Ý	ÊHÂˆY\“\ÝË™˜YH›™]Ñ˜Y

NÂˆY\“\ÝËŒYY][™ÈHYNÂˆBˆœØ]™J
NÂˆœ™Yœ™\Ú

NÂˆKYJNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	Ú[œ]	Ë
JHOˆÂˆYˆ
K\™Ù]šYOOH	Ý›\Ý˜[YIÊBˆY\“\ÝË™˜Y›˜[YHHK\™Ù]˜[YNÂˆYˆ
K\™Ù]šYOOH	ÝœÙX\˜Ú	ÊHÂˆœ]Y\žHHK\™Ù]˜[YNÂˆXÚÙ\”›ÝÜÈH[Âˆ]\HØÝ[Y[˜Ü™X]Q[[Y[
	Ù]‰ÊNÂˆ\š[›™\’SHœXÚÙ\Š
NÂˆ›ÛÝœ]Y\žTÙ[XÝÜŠ	ÈÝœ™\Ý[ÉÊKš[›™\’SBˆ\œ]Y\žTÙ[XÝÜŠ	ÈÝœ™\Ý[ÉÊKš[›™\’SÂˆÛÛœÝ[H›ÛÝœ]Y\žTÙ[XÝÜŠ	ÈÝœ™\Ý[ÉÊNÂˆYˆ
]Y\“\ÝËœXÚËœØÛÜJBˆŒÙX\˜Ú
K\™Ù][›ÝÜÈOˆÂˆXÚÙ\”›ÝÜÈH›ÝÜÎÂˆ[š[›™\’SHXÚÙ\•[\Ê›ÝÜÊH	ÏÛ\ÜÏH›]]Y“›ÈX]Ú[™ÈØ[Y\È›Ý[™Ü‰ÎÂˆYˆ
›ÝÜË›[™Ý
Bˆ[š[œÙ\Y˜XÙ[S
	Ø™Y›Ü™Y[™	Ë	Ï]ˆÝ[OH™ÜšYXÛÛ[[ŽŒKËLH‰È
ÈLÐÜ™Y]

H
È	ÏÙ]‰ÊNÂˆJNÂˆBˆKYJNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ØÚ[™ÙIË
JHOˆÂˆ]ÈHK\™Ù]™]\Ù]œÙ[XÝÂˆYˆ
ZÊBˆ™]\›ŽÂˆYˆ
ÈOOH	ÜØÛÜIÊBˆœØÛÜHHK\™Ù]˜[YNÂˆYˆ
ÈOOH	ØØ]YÛÜžIÊBˆ˜Ø]YÛÜžHHK\™Ù]˜[YNÂˆYˆ
ÈOOH	ÜÛÜ	ÊBˆœÛÜHK\™Ù]˜[YNÂˆœ™Yœ™\Ú

NÂˆKYJNÂˆY\“\ÝËŒYY][™ÈHYNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ÚÙ^YÝÛ‰Ë
JHOˆÂˆYˆ
K\™Ù]šYOOH	Ý›\Ý˜[YIÈ	‰ˆKšÙ^HOOH	Ñ[\‰ÊHÂˆKœ™]™[Y˜][

NÂˆ›ÛÝœ]Y\žTÙ[XÝÜŠ	ÖÙ]K]H]XÛÛ™š\›H—IÊOË˜ÛXÚÊ
NÂˆBˆJNÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ÜØÜ›Û	ËŒ\ØÜ›ÛÈ\ÜÚ]™NˆYHJNÂˆ™]È]]][Û“ØœÙ\™\Š

HOˆŒ\ØÜ›Û

JK›ØœÙ\™J›ÛÝÈÚ[\ÝˆYHJNÂˆÛÛÝ[HŒXÛÝ[

NÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	Ü™\Ú^™IË

HOˆÂˆYˆ
ÛÛÝ[OOHŒXÛÝ[

JHÂˆÛÛÝ[HŒXÛÝ[

NÂˆYˆ
›ÛÝœ]Y\žTÙ[XÝÜŠ	Ë™\Ü^IÊJBˆœ™Yœ™\Ú

NÂˆBˆJNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ÝÝXÚÝ\	Ë
JHOˆÂˆYˆ
KÝXÚ\Ë›[™ÝOOHJHÂˆ]HK˜Ú[™ÙYÝXÚ\ÖÌNÂˆŒœÝ\
K˜ÛY[˜ÛY[KšY[YšY\‹YJNÂˆBˆKÈ\ÜÚ]™NˆYHJNÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ÝÝXÚ[Ý™IË
JHOˆÂˆ]HšÛÂˆYˆ
ZËÝXÚ
Bˆ™]\›ŽÂˆ]HË‹‹™K˜Ú[™ÙYÝXÚ\×K™š[™


HOˆšY[YšY\ˆOOHœY
NÂˆYˆ

BˆŒ›[Ý™JK˜ÛY[˜ÛY[JNÂˆKÈ\ÜÚ]™Nˆ˜[ÙHJNÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ÝÝXÚ[™	Ë
JHOˆÂˆYˆ
šÛËÝXÚ	‰ˆË‹‹™K˜Ú[™ÙYÝXÚ\×KœÛÛYJ

HOˆšY[YšY\ˆOOHšÛœY
JHÂˆYˆ
šÛ™ÚÜÝ	‰ˆK˜Ø[˜Ù[X›JBˆKœ™]™[Y˜][

NÂˆŒ™[™

NÂˆBˆKÈ\ÜÚ]™Nˆ˜[ÙHJNÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ÝÝXÚØ[˜Ù[	Ë

HOˆÂˆYˆ
šÛËÝXÚ
BˆŒ™[™
YJNÂˆJNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ÜÚ[\™ÝÛ‰Ë
JHOˆÂˆYˆ
KœÚ[\•\HOOH	ÝÝXÚ	È	‰ˆK˜]ÛˆOOH
BˆŒœÝ\
KK˜ÛY[K˜ÛY[KKœÚ[\’Y˜[ÙJNÂˆKYJNÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ÜÚ[\›[Ý™IË
JHOˆÂˆYˆ
šÛ	‰ˆ]šÛÝXÚ	‰ˆKœÚ[\’YOOHšÛœY
BˆŒ›[Ý™JKK˜ÛY[K˜ÛY[JNÂˆKÈ\ÜÚ]™Nˆ˜[ÙHJNÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ÜÚ[\\	Ë
JHOˆÂˆYˆ
šÛ	‰ˆ]šÛÝXÚ	‰ˆKœÚ[\’YOOHšÛœY
BˆŒ™[™

NÂˆJNÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ÜÚ[\˜Ø[˜Ù[	Ë
JHOˆÂˆYˆ
šÛ	‰ˆ]šÛÝXÚ
BˆŒ™[™
YJNÂˆJNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ØÛÛ^Y[IË
JHOˆÂˆYˆ
K\™Ù]˜ÛÜÙ\Ý
	ÖÙ]K]™˜Y×N››Ý
Ù]K]ž›Û™OH˜˜XÚÛÙÈ—JKÙ]KMMš[™WIÊJBˆKœ™]™[Y˜][

NÂˆJNÂŸB™^Ü[˜Ý[ÛˆØYY\‘˜YÐ[™]XÚ[™\œÊ
HÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ÝÙÙÛIË
]™[
HOˆÂˆÛÛœÝ]Z[ÈH]™[\™Ù]ÂˆYˆ
]Z[È[œÝ[˜Ù[ÙˆS]Z[Ñ[[Y[	‰ˆ]Z[Ë˜Û\ÜÓ\Ý˜ÛÛZ[œÊ	ÝŒY˜YÉÊJBˆŒ[Ü[ˆH]Z[Ë›Ü[ŽÂˆKYJNÂˆŒY˜YÈH™XY™YŠ	Ü^\š[Y\‘˜YÉË×JNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ØÚ[™ÙIË
JHOˆÂˆYˆ
K\™Ù]š\Ð]šX]J	Ù]K]Œ\ÉÊJBˆÜš]T™YŠ	Ü^\š[˜[Ø^\Õ\ÉËK\™Ù]˜ÚXÚÙY
NÂˆKYJNÂˆY\“\ÝËŒ\Ý\H	ÉÎÂˆ™]È]]][Û“ØœÙ\™\ŠŒ\ÊK›ØœÙ\™J›ÛÝÈÚ[\ÝˆYHJNÂˆÙ][Y[Ý]
ŒÚ[™K
NÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ØÚ[™ÙIË
JHOˆÂˆYˆ
K\™Ù]š\Ð]šX]J	Ù]K]Œ]ÙZYÚÉÊJBˆÜš]T™YŠ	Ü^\š[˜\ÚÕÙZYÚÉËK\™Ù]˜ÚXÚÙY
NÂˆKYJNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ØÛXÚÉË
JHOˆÂˆ]ˆHK\™Ù]˜ÛÜÙ\Ý
	Ø]Û‰ÊNÂˆYˆ
XŠBˆ™]\›ŽÂˆYˆ
‹™]\Ù]Œ\™\Ý[YJHÂˆŒ\™\Ý[YJ‹™]\Ù]Œ\™\Ý[YJNÂˆ™]\›ŽÂˆBˆYˆ
‹™]\Ù]ŒY[]H	‰ˆÛÛ™š\›J	Ñ[]H\È˜YÉÊJHÂˆŒY˜YÈHŒY˜YË™š[\Š

HOˆšYOOH‹™]\Ù]ŒY[]JNÂˆŒ\\œÚ\Ý

NÂˆœ™Yœ™\Ú

NÂˆBˆKYJNÂˆÚ[™ÝË˜Y]™[\Ý[™\Š	ÜYÙZYIË

HOˆÂˆYˆ
˜]šYØ][Û‹œYÙHOOH	ÜÙXÝ[Û‰È	‰ˆ˜]šYØ][Û‹œÙXÝ[ÛˆOOH	Ô˜[šÚ[™ÜÉÈ	‰ˆY\“\ÝËXˆOOH	ØÝ\ÝÛIÊBˆŒ\Ý\Ú

NÂˆJNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ØÛXÚÉË
JHOˆÂˆ]›ÝÈHK\™Ù]˜ÛÜÙ\Ý
	ÖÙ]K\[\ÝIÊNÂˆYˆ
›ÝÈ	‰ˆYK\™Ù]˜ÛÜÙ\Ý
	Ø]Û‰ÊJHÂˆKœÝÜ[[YYX]T›ÜYØ][ÛŠ
NÂˆŒ]šY]Ê›ÝË™]\Ù]œ\Ý
NÂˆBˆKYJNÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ÚÙ^YÝÛ‰Ë
JHOˆÂˆYˆ
K\™Ù]›X]Ú\Ê	ÖÙ]K\[\ÝIÊH	‰ˆÉÑ[\‰Ë	È	×Kš[˜ÛY\ÊKšÙ^JJHÂˆKœ™]™[Y˜][

NÂˆŒ]šY]ÊK\™Ù]™]\Ù]œ\Ý
NÂˆBˆJNÂŸB™^Ü[˜Ý[Ûˆ]XÚ›Ø][™ÕY\XÝ[ÛœÊ
HÂˆ
[˜Ý[Ûˆ

HÂˆ[˜Ý[ÛˆÞ[˜Ñ›Ø]

HÂˆ]ÛÝ\˜ÙHH›ÛÝœ]Y\žTÙ[XÝÜŠ	ËŒXZÙ\‰ÊK˜\ˆHØÝ[Y[œ]Y\žTÙ[XÝÜŠ	ËœŒÌY›Ø]	ÊNÂˆYˆ
\ÛÝ\˜ÙHˆ˜]šYØ][Û‹œYÙHOOH	ÜÙXÝ[Û‰Èˆ˜]šYØ][Û‹œÙXÝ[ÛˆOOH	Ô˜[šÚ[™ÜÉÈˆ›[ÙHOOH	ÝY\‰ÈˆY\“\ÝËXˆOOH	Ø]]ÉÈˆY\“\ÝËœXÚÊHÂˆ˜\Ëœ™[[Ý™J
NÂˆ™]\›ŽÂˆBˆYˆ
X˜\ŠHÂˆ˜\ˆHØÝ[Y[˜Ü™X]Q[[Y[
	Ù]‰ÊNÂˆ˜\‹˜Û\ÜÓ˜[YHH	ÜŒÌY›Ø]	ÎÂˆ˜\‹š[›™\’SBˆ	Ï]ÛˆÛ\ÜÏHœŒÌ\Ú\™HÝ™ÈšY]Ð›ÞHŒˆÚYHŒŒˆˆZYÚHŒŒˆˆš[H››Û™HˆÝ›ÚÙOH˜Ý\œ™[ÛÛÜˆˆÝ›ÚÙK]ÚYHŒˆˆÝ›ÚÙK[[™XØ\Hœ›Ý[™ˆÝ›ÚÙK[[™Z›Ú[Hœ›Ý[™Ú\˜ÛHÞHŒNˆÞOHHˆHŒÈ‹ÏÚ\˜ÛHÞHˆˆÞOHŒLˆˆHŒÈ‹ÏÚ\˜ÛHÞHŒNˆÞOHŒNHˆHŒÈ‹Ï]H›NHLH‹MKMˆˆˆ‹ÏÜÝ™Ï”Ú\™OØ]Û]ÛˆÛ\ÜÏHŒXZÙ\ˆØ]Û‰ÎÂˆØÝ[Y[˜›ÙK˜\[™
˜\ŠNÂˆ˜\‹œ]Y\žTÙ[XÝÜŠ	ËœŒÌ\Ú\™IÊK›Û˜ÛXÚÈH

HOˆÂˆ]Ø]™YHœØ]™Y™š[™


HOˆšYOOHŒÙ[XÝY
NÂˆ]HØ]™YÂˆ˜[YNˆŒ]H	Ó^H™]šY]ÙYØ[Y\ÈY\ˆ\Ý	ËˆY\œÎˆØš™XÝ™œ›ÛQ[šY\ÊØš™XÝšÙ^\Ê˜ÛÛÜœÊK›X\


HOˆÂˆˆœ˜[šÑ]J
Bˆ™š[\Š

HOˆY\ŠœØÛÜ™JHOOH
Bˆ›X\


HOˆšY
KˆJJKˆNÂˆŒY^Ü
YJNÂˆNÂˆ˜\‹œ]Y\žTÙ[XÝÜŠ	ËŒXZÙ\‰ÊK›Û˜ÛXÚÈH

HOˆ›ÛÝœ]Y\žTÙ[XÝÜŠ	ËŒXZÙ\‰ÊOË˜ÛXÚÊ
NÂˆBˆ]XZÙ\ˆH˜\‹œ]Y\žTÙ[XÝÜŠ	ËŒXZÙ\‰ÊNÂˆYˆ
XZÙ\‹š[›™\’SOOHÛÝ\˜ÙKš[›™\’S
BˆXZÙ\‹š[›™\’SHÛÝ\˜ÙKš[›™\’SÂˆXZÙ\‹˜Û\ÜÓ\ÝÙÙÛJ	ÝŒ\™\Ý[YIËÛÝ\˜ÙK˜Û\ÜÓ\Ý˜ÛÛZ[œÊ	ÝŒ\™\Ý[YIÊJNÂˆXZÙ\‹˜Û\ÜÓ\ÝÙÙÛJ	ÜÚ[™IËÛÝ\˜ÙK˜Û\ÜÓ\Ý˜ÛÛZ[œÊ	ÜÚ[™IÊJNÂˆYˆ
\ÛÝ\˜ÙK˜Û\ÜÓ\Ý˜ÛÛZ[œÊ	ÜŒÌ\ÛÝ\˜ÙIÊJBˆÛÝ\˜ÙK˜Û\ÜÓ\Ý˜Y
	ÜŒÌ\ÛÝ\˜ÙIÊNÂˆBˆ™]È]]][Û“ØœÙ\™\ŠÞ[˜Ñ›Ø]
K›ØœÙ\™J›ÛÝÂˆÚ[\ÝˆYKˆÝX™YNˆYKˆ]šX]\ÎˆYKˆ]šX]Qš[\ŽˆÉØÛ\ÜÉ×KˆJNÂˆÞ[˜Ñ›Ø]

NÂˆ›ÛÝ˜Y]™[\Ý[™\Š	ØÛXÚÉË
JHOˆÂˆYˆ
YK\™Ù]˜ÛÜÙ\Ý
	ÖÙ]K\ŒÌOH˜ÛX\ˆ—IÊJBˆ™]\›ŽÂˆKœÝÜ[[YYX]T›ÜYØ][ÛŠ
NÂˆYˆ
]Y\“\ÝË™˜Y
Bˆ™]\›ŽÂˆ]YHY\“\ÝË™˜YšYÂˆ]HŒYX[ÙÊ	Ï]ˆÛ\ÜÏHœŒÌX[\¸¦¨Ù]Ï‘\ØØ\™Y\ˆ\ÝÏÚÏ\™H[ÝHÝ\™H[ÝHØ[È[]H\È˜YÈ\ÈØ[››Ý™H[™Û™KÜ]ˆÛ\ÜÏHŒ˜]ÛœÈ]Ûˆ]KXØ[˜Ù[Ø[˜Ù[Ø]Û]ÛˆÛ\ÜÏHœŒÌ\™Yˆ]KXÛX\‘[]H˜YØ]ÛÙ]‰ÊNÂˆ˜Û\ÜÓ\Ý˜Y
	ÜŒÌXÛX\‘X[ÙÉÊNÂˆœ]Y\žTÙ[XÝÜŠ	ÖÙ]KXØ[˜Ù[IÊK›Û˜ÛXÚÈH

HOˆ˜ÛÜÙJ
NÂˆœ]Y\žTÙ[XÝÜŠ	ÖÙ]KXÛX\—IÊK›Û˜ÛXÚÈH

HOˆÂˆYˆ
Y\“\ÝË™˜YËšYOOHY
HÂˆŒY˜YÈHŒY˜YË™š[\Š

HOˆšYOOHY
NÂˆœØ]™YHœØ]™Y™š[\Š

HOˆšYOOHY
NÂˆY\“\ÝË™˜YH[ÂˆŒ\\œÚ\Ý

NÂˆœØ]™J
NÂˆ˜ÛÜÙJ
NÂˆY\“\ÝËXˆH	Ø]]ÉÎÂˆŒÙ[XÝYH	ÉÎÂˆŒ˜[œÚ][ÛŠ
NÂˆŒÌ‘\ØØ\™Y

NÂˆBˆ[ÙBˆ˜ÛÜÙJ
NÂˆNÂˆKYJNÂˆJJ
NÂŸB