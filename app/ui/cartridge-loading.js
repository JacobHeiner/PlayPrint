import { homeControllerConnectionArt } from './home-pull-refresh.js';
import { esc } from './dom.js';
let instance = 0;
// Startup retains its branded cartridge; the Home feed has its own in-flow state.
export const homeFeedPending = '<div class="muted ppHomeFeedPending ppHomeConnection" role="status">' +
    homeControllerConnectionArt + '<span>Connecting to the feed…</span></div>';
export const homePagePending = homeFeedPending.replace('Connecting to the feed…', 'Loading more activity…');
function showHomeConnectionSuccess(slot) {
    slot.hidden = false;
    slot.innerHTML = '<div class="ppHomeConnection ppHomeConnectionSuccess" aria-hidden="true">' + homeControllerConnectionArt + '</div>';
    const success = slot.firstElementChild;
    setTimeout(() => {
        if (slot.firstElementChild !== success)
            return;
        slot.hidden = true;
        slot.replaceChildren();
    }, 220);
}
/** New content paints immediately; acknowledgement occupies its own flow slot. */
export function finishHomeFeedConnection(host, pagination = false) {
    const slot = pagination ? host : host.previousElementSibling;
    if (!(slot instanceof HTMLElement) || (!pagination && (!slot.hasAttribute('data-home-connection-success') ||
        !host.querySelector('.ppHomeConnection'))))
        return;
    showHomeConnectionSuccess(slot);
}
/** Both loading sizes use the same approved V3 cartridge artwork and keyframes. */
export function cartridgeLoading(label = 'Loading', size = 'standard') {
    const mini = size === 'mini';
    const id = 'pp6112-' + ++instance;
    const clip = id + '-slot';
    const shell = id + '-shell';
    const cart = id + '-cart';
    const keyframes = id.replace(/-/g, '');
    const phaseStart = '-3.45s';
    return `<div class="${mini ? 'pp6112mini' : 'pp6112loader'}" role="status"${mini ? '' : ' aria-label="' + esc(label) + '"'}>
${mini ? '' : '<span class="pp6112sr">' + esc(label) + '</span>'}
<svg viewBox="${mini ? '24 24 292 234' : '0 0 340 290'}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="--pp6112-phase-start:${phaseStart}">
<style>
.${keyframes}cart{animation:${keyframes}cart 4.6s infinite;animation-delay:var(--pp6112-phase-start);transform-origin:170px 110px}
.${keyframes}machine{animation:${keyframes}machine 4.6s infinite;animation-delay:var(--pp6112-phase-start);transform-origin:170px 220px}
.${keyframes}puffA{transform-box:fill-box;transform-origin:center;animation:${keyframes}puffA 4.6s infinite;animation-delay:var(--pp6112-phase-start)}
.${keyframes}puffB{transform-box:fill-box;transform-origin:center;animation:${keyframes}puffB 4.6s infinite;animation-delay:var(--pp6112-phase-start)}
.${keyframes}led{animation:${keyframes}led 4.6s infinite;animation-delay:var(--pp6112-phase-start)}
.${keyframes}gust{stroke-dasharray:34 166;stroke-dashoffset:34;opacity:0;animation:${keyframes}gust 4.6s linear infinite;animation-delay:var(--pp6112-phase-start)}
.${keyframes}gust:nth-child(2),.${keyframes}gust:nth-child(5){animation-delay:calc(var(--pp6112-phase-start) + .035s)}
.${keyframes}gust:nth-child(3),.${keyframes}gust:nth-child(4){animation-delay:calc(var(--pp6112-phase-start) + .07s)}
@keyframes ${keyframes}gust{0%,44%{stroke-dashoffset:34;opacity:0}45%{stroke-dashoffset:34;opacity:1}56%{stroke-dashoffset:-100;opacity:1}57%,100%{stroke-dashoffset:-134;opacity:0}}
@keyframes ${keyframes}cart{0%,18%{transform:translateY(68px)}20%{transform:translateY(71px);animation-timing-function:cubic-bezier(.15,.8,.25,1.3)}32%{transform:translateY(-37px) rotate(12deg);animation-timing-function:cubic-bezier(.2,.7,.3,1)}41%{transform:translateY(-25px) rotate(98deg)}46%,65%{transform:translateY(-23px) rotate(90deg)}76%{transform:translateY(-40px) rotate(-9deg)}81%{transform:translateY(-29px) rotate(0deg);animation-timing-function:cubic-bezier(.7,0,.9,.4)}89%{transform:translateY(71px)}93%{transform:translateY(64px)}97%,100%{transform:translateY(68px)}}
@keyframes ${keyframes}machine{0%,19%,24%,88%,100%{transform:translateY(0) rotate(0)}21%{transform:translateY(2px) rotate(-.8deg)}90%{transform:translateY(4px) scaleY(.96) rotate(.8deg)}93%{transform:translateY(-2px) scaleY(1.025) rotate(-.6deg)}96%{transform:translateY(1px) rotate(.3deg)}}
@keyframes ${keyframes}puffA{0%,48%{opacity:0;transform:translate(0,0) scale(.25)}52%{opacity:.8}65%{opacity:0;transform:translate(27px,-37px) rotate(100deg) scale(1.5)}100%{opacity:0}}
@keyframes ${keyframes}puffB{0%,54%{opacity:0;transform:translate(0,0) scale(.2)}58%{opacity:.7}70%{opacity:0;transform:translate(36px,22px) rotate(-100deg) scale(1.4)}100%{opacity:0}}
@keyframes ${keyframes}led{0%,18%,94%,100%{fill:#78b5ff}24%,88%{fill:#344255}91%{fill:#d4eaff}}
@media(prefers-reduced-motion:reduce){.${keyframes}cart{animation:none;transform:translateY(68px)}.${keyframes}machine{animation:none}.${keyframes}puffA,.${keyframes}puffB,.${keyframes}gust{animation:none;opacity:0}.${keyframes}led{animation:none;fill:#78b5ff}}
</style>
<defs>
<linearGradient id="${shell}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c5ced9"/><stop offset="1" stop-color="#8e9cad"/></linearGradient>
<linearGradient id="${cart}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#dce2e9"/><stop offset="1" stop-color="#a6b2c2"/></linearGradient>
<clipPath id="${clip}"><path d="M0 0H340V176H216V184H124V176H0Z"/></clipPath>
</defs>
<ellipse cx="170" cy="241" rx="100" ry="10" fill="#080d16" opacity=".55"/>
<g class="${keyframes}machine">
<rect x="82" y="176" width="176" height="57" rx="12" fill="#596779"/>
<rect x="82" y="167" width="176" height="49" rx="12" fill="url(#${shell})"/>
<rect x="113" y="171" width="114" height="17" rx="5" fill="#68778a"/>
<rect x="119" y="174" width="102" height="11" rx="3" fill="#111722"/>
<rect x="96" y="199" width="27" height="7" rx="3" fill="#6b788b"/><rect x="217" y="199" width="27" height="7" rx="3" fill="#6b788b"/>
<circle class="${keyframes}led" cx="170" cy="225" r="3.5" fill="#78b5ff"/>
<path d="M100 219H143M197 219H240" stroke="#475568" stroke-width="2" stroke-linecap="round"/>
<g clip-path="url(#${clip})"><g class="${keyframes}cart">
<rect x="129" y="77" width="82" height="69" rx="7" fill="url(#${cart})" stroke="#8492a5" stroke-width="2"/>
<rect x="137" y="86" width="66" height="37" rx="4" fill="#426fae"/>
<image href="./assets/playprint-symbol.png" x="159" y="90" width="22" height="29" preserveAspectRatio="xMidYMid meet"/>
<path d="M135 131H205V144H135Z" fill="#8492a5"/>
<path d="M141 138H199" stroke="#e2b56d" stroke-width="5" stroke-dasharray="3 3"/><path d="M138 128H202" stroke="#728196" stroke-width="1.5"/>
</g></g>
<path d="M119 185H221" stroke="#78879a" stroke-width="3" stroke-linecap="round"/>
</g>
<g fill="none" stroke="#c1dfff" stroke-width="2.3" stroke-linecap="round">
<path class="${keyframes}gust" pathLength="100" d="M40 87C66 85 88 58 134 51"/>
<path class="${keyframes}gust" pathLength="100" d="M40 87C70 85 95 70 134 65"/>
<path class="${keyframes}gust" pathLength="100" d="M40 87C70 87 99 78 134 80"/>
<path class="${keyframes}gust" pathLength="100" d="M40 87C70 87 99 96 134 94"/>
<path class="${keyframes}gust" pathLength="100" d="M40 87C70 89 95 104 134 109"/>
<path class="${keyframes}gust" pathLength="100" d="M40 87C66 89 88 116 134 123"/>
</g>
<g class="${keyframes}puffA" fill="#d5e3ef"><path d="M141 63C132 63 130 53 138 50C136 40 150 36 155 44C166 39 174 51 167 57C169 66 154 71 149 64Z"/></g>
<g class="${keyframes}puffB" fill="#b4c7d9"><path d="M141 111C134 111 132 103 139 100C137 92 148 89 153 96C162 93 169 104 161 108C160 116 148 119 144 111Z"/></g>
${mini ? '' : '<text x="170" y="267" text-anchor="middle" font-size="11" font-weight="600" letter-spacing="4" font-family="sans-serif" fill="#91a0b6">LOADING</text>'}
</svg>${mini ? '<span>' + esc(label) + '</span>' : ''}</div>`;
}
/** Keep a still image of the loader for its short fade after its live SVG is removed. */
export function prepareLoadingExit(active, rect = active.getBoundingClientRect()) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !rect.width || !rect.height ||
        (!document.documentElement.classList.contains('pp650ready') && !active.closest('#pp650screen')))
        return () => { };
    const snapshot = active.cloneNode(true);
    snapshot.classList.add('pp6112loader-exit');
    snapshot.setAttribute('aria-hidden', 'true');
    snapshot.removeAttribute('role');
    Object.assign(snapshot.style, {
        position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`,
        width: `${rect.width}px`, height: `${rect.height}px`, margin: '0',
        zIndex: '2147483001', pointerEvents: 'none',
    });
    snapshot.querySelectorAll('*').forEach(node => node.style.animationPlayState = 'paused');
    return () => {
        document.body.append(snapshot);
        const fade = snapshot.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 180,
            easing: 'ease-out',
        });
        fade.addEventListener('finish', () => snapshot.remove(), { once: true });
    };
}
/** Replace content immediately while fading a frozen, non-animated snapshot of the old loader. */
export function replaceLoadingContent(host, html) {
    const active = host.querySelector('.pp6112loader');
    if (active && html.includes('pp6112loader'))
        return;
    if (!active) {
        host.innerHTML = html;
        return;
    }
    const finishExit = prepareLoadingExit(active);
    host.innerHTML = html;
    finishExit();
}
