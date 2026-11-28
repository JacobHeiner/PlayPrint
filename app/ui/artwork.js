import { bonus, calc, num, pp632Title } from '../domain/scoring.js';
import { readPref, writePref } from '../services/preferences.js';
import { reviewLibrary } from '../state/review-library.js';
import { root } from './dom.js';
import { pp633Icon } from './icons.js';
import { pp632Share } from './review-export.js';
const pp63Stages = [
    [1, 'Origin'],
    [10, 'Formation'],
    [25, 'Bloom'],
    [50, 'Resonance'],
    [100, 'Spectrum'],
    [500, 'Radiance'],
    [1000, 'Legacy'],
];
function pp63Hash(s) {
    let h = 2166136261;
    for (let c of String(s)) {
        h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    }
    return h >>> 0;
}
export function pp63DNA() {
    let v = readPref('playprint.artDNA', null);
    if (v === null) {
        v = crypto.getRandomValues(new Uint32Array(1))[0];
        writePref('playprint.artDNA', v);
    }
    return v;
}
export function pp63History() {
    return [...reviewLibrary.library].sort((a, b) => (a.saved || 0) - (b.saved || 0) || String(a.id).localeCompare(String(b.id)));
}
export function pp63Stage(n) {
    return pp63Stages.filter((x) => x[0] <= n).at(-1)?.[1] || 'Unwritten';
}
export function pp63Page() {
    return `<div class="pp63"><div class="pp63art"><canvas width="720" height="720" aria-label="Your mathematical gaming artwork"></canvas><div class="pp63caption"><strong data-pp63stage></strong><span data-pp63count></span></div></div><p data-pp63empty class="muted" hidden>Complete your first review to begin your PlayPrint.</p><button class="pp631share pp633share" data-pp63="share">${pp633Icon('share')}Share</button><div class="pp63controls"><h3>PlayPrint Evolution</h3><div class="pp63row"><button data-pp63="play" aria-label="Play evolution">${pp633Icon('play')}</button><input data-pp63range type="range" min="0" max="${reviewLibrary.library.length}" value="${reviewLibrary.library.length}" aria-label="Review history timeline"></div><div class="pp63row"><small>First review</small><small>Present day</small></div><div class="pp63row"><button data-pp63="restart">${pp633Icon('restart')} Restart</button><label>Speed <select data-pp63speed><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label></div><div class="pp63milestones">${pp63Stages.map(([n, name]) => `<button data-pp63jump="${n}" ${n > reviewLibrary.library.length ? 'disabled' : ''}>${n.toLocaleString()}<small>${name}</small></button>`).join('')}</div><p class="muted" data-pp63next></p></div></div>`;
}
function pp63Model(rows, dna) {
    let n = rows.length, sum = 0, sq = 0, depth = 0, bonusCount = 0, cat = [0, 0, 0], cn = [0, 0, 0], weights = [0, 0, 0], game = 0;
    for (let x of rows) {
        let z = calc(x), v = z.base ?? 0;
        sum += v;
        sq += v * v;
        bonusCount += bonus(x);
        game =
            (Math.imul(game, 16777619) +
                pp63Hash((x.gameId || x.name) + ':' + pp632Title(x.name) + ':' + x.id + ':' + x.saved)) >>>
                0;
        for (let i = 0; i < 3; i++) {
            weights[i] += x.weights[i] || 0;
            let actual = x.expanded?.[i]
                ? x.details[i].filter(num)
                : num(x.direct?.[i])
                    ? [x.direct[i]]
                    : [];
            if (x.deep && actual.length) {
                cat[i] += actual.reduce((a, b) => a + b, 0);
                cn[i] += actual.length;
                depth += x.expanded[i] ? actual.length : 0;
            }
        }
    }
    let avg = n ? sum / n : 50, variance = n ? Math.sqrt(Math.max(0, sq / n - avg * avg)) : 0;
    let taste = cat.map((v, i) => (cn[i] ? v / cn[i] : 2.5));
    let w = weights.reduce((a, b) => a + b, 0) || 1;
    return {
        n,
        dna,
        avg,
        variance,
        depth: n ? depth / (18 * n) : 0,
        taste,
        weights: weights.map((v) => v / w),
        game,
        bonusCount,
        unique: new Set(rows.map((x) => x.gameId || x.name)).size,
    };
}
export function pp63Geometry(m, rows = []) {
    const { dna } = m, lines = [], dots = [], tau = Math.PI * 2;
    const palettes = [
        ['#2878bd', '#64cce8'],
        ['#327ed4', '#83e8eb'],
        ['#6755c7', '#b3a0fa'],
        ['#a342a4', '#f28dc7'],
        ['#dc746c', '#ffb995'],
        ['#c99b45', '#ffe4a0'],
        ['#fff0c5', '#ffffff'],
    ];
    const radii = [153, 145, 121, 105, 78, 51, 28], widths = [29, 35, 20, 43, 23, 19, 11], counts = [8, 8, 12, 6, 10, 7, 9];
    const orientation = ((dna % 1000) / 1000) * tau, shift = (dna % 3) - 1;
    const bez = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
    for (let i = 0; i < rows.length; i++) {
        const x = rows[i], birth = i + 1, layer = pp63Stages.filter((q) => q[0] <= birth).length - 1, h = pp63Hash(dna + ':' + x.name + ':' + pp632Title(x.name) + ':' + x.id + ':' + x.saved), rand = (k) => pp63Hash(h + ':' + k) / 4294967296;
        const extra = birth > 1000, L = extra ? Math.floor(rand(90) * 7) : layer, R = radii[L], W = widths[L], n = counts[L] + shift, pal = palettes[L], rating = calc(x).base ?? 50;
        const first = pp63Stages[layer][0] === birth, copies = first ? n : birth < 25 ? n : birth < 100 ? Math.ceil(n / 2) : birth < 1000 ? 2 : 1;
        for (let j = 0; j < copies; j++) {
            const petal = first || birth < 25 ? j : (Math.floor(rand(31) * n) + j) % n, angle = orientation + (petal * tau) / n + L * 0.19, pts = [];
            const inset = first ? 0 : rand(j + 10) * 0.22, r = R * (1 - inset), w = W * (0.65 + rand(j + 20) * 0.55) * (1 - inset), base = L === 2 ? r * 0.32 : r * 0.15, lean = (rand(j + 50) - 0.5) * w * 0.35;
            const family = L === 2 || L === 5 ? 1 : L === 3 || L === 6 ? 2 : L === 4 ? 3 : 0;
            const tip = family === 1 ? 0 : family === 3 ? lean : 0, shoulder = family === 1 ? w * 0.85 : family === 2 ? w * 1.3 : w;
            for (let k = 0; k <= 96; k++) {
                const side = k <= 48 ? 1 : -1, t = k <= 48 ? k / 48 : (96 - k) / 48;
                const px = bez(0, side * shoulder, side * w * (family === 1 ? 0.48 : family === 2 ? 0.75 : 1.05), tip, t), py = bez(-base, -r * 0.43, -r * (family === 1 ? 0.72 : 1.03), -r, t);
                pts.push([
                    180 + px * Math.cos(angle) - py * Math.sin(angle),
                    180 + px * Math.sin(angle) + py * Math.cos(angle),
                ]);
            }
            lines.push({
                pts,
                color: pal[(j + Math.floor(rand(71) * 2)) % 2],
                width: first ? 1.35 : birth < 100 ? 0.72 : 0.48,
                alpha: first ? 0.94 : birth < 100 ? 0.65 : 0.38,
                layer: L,
                birth,
                fill: first && L > 0 ? pal[0] : null,
            });
        }
        const dotCount = first ? 24 : birth < 100 ? 5 : birth < 1000 ? 2 : 1;
        for (let j = 0; j < dotCount; j++) {
            const a = orientation + (Math.floor(rand(j + 100) * n) * tau) / n + L * 0.19 + (rand(j + 200) - 0.5) * 0.35, r = R * (0.45 + rand(j + 300) * 0.62), depth = rand(j + 600);
            dots.push({
                x: 180 + r * Math.cos(a),
                y: 180 + r * Math.sin(a),
                r: 0.45 + depth ** 3 * 2.1,
                c: bonus(x) && j === 0 ? '#fff0bd' : pal[j % 2],
                a: 0.35 + rand(j + 500) * 0.55,
                birth,
                depth,
            });
        }
    }
    return { lines, dots };
}
let pp63Session = null;
function pp63Mount() {
    let el = root.querySelector('.pp63');
    if (!el || el === pp63Session?.el)
        return;
    let rows = pp63History(), dna = pp63DNA(), canvas = el.querySelector('canvas'), ctx = canvas.getContext('2d'), range = el.querySelector('[data-pp63range]'), play = el.querySelector('[data-pp63=play]'), motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let n = rows.length, art = pp63Geometry({ dna }, rows), position = n, drawStart = performance.now(), playing = false, started = 0, from = 0, holdUntil = 0, last = 0;
    let session = { el };
    pp63Session = session;
    function update(v, draw = false) {
        n = Math.max(0, Math.min(rows.length, Math.round(v)));
        position = n;
        range.value = String(n);
        el.querySelector('[data-pp63stage]').textContent = pp63Stage(n);
        el.querySelector('[data-pp63count]').textContent =
            n.toLocaleString() + ' ' + (n === 1 ? 'review' : 'reviews');
        el.querySelector('[data-pp63empty]').hidden = !!rows.length;
        let next = pp63Stages.find((x) => x[0] > n);
        el.querySelector('[data-pp63next]').textContent = next
            ? `${next[0] - n} reviews until ${next[1]}`
            : 'Your PlayPrint continues to evolve.';
        drawStart = draw ? performance.now() : -10000;
    }
    function toggle(v) {
        playing = v;
        play.innerHTML = pp633Icon(v ? 'pause' : 'play');
        play.setAttribute('aria-label', v ? 'Pause evolution' : 'Play evolution');
        if (v) {
            if (n === rows.length)
                update(0);
            from = position;
            started = performance.now();
            holdUntil = 0;
        }
    }
    function frame(t) {
        if (!el.isConnected || pp63Session !== session)
            return;
        if (playing) {
            let speed = +el.querySelector('[data-pp63speed]').value, duration = Math.max(5000, Math.min(45000, rows.length * 220)) / speed;
            let target = Math.min(rows.length, from + ((t - started) / duration) * rows.length);
            if (Math.floor(target) !== n)
                update(Math.floor(target));
            position = target;
            if (target >= rows.length)
                toggle(false);
        }
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.fillStyle = '#070d19';
        ctx.fillRect(0, 0, 360, 360);
        let progress = motion ? Math.min(1, (t - drawStart) / 1500) : 1;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < art.lines.length; i++) {
            let l = art.lines[i], p = Math.max(0, Math.min(1, position - l.birth + 1, (progress - (i / art.lines.length) * 0.35) / 0.65));
            if (!p)
                continue;
            let wavePhase = t * 0.00032 - l.layer * 0.62 - i * 0.018;
            let breath = motion ? 1 + 0.023 * Math.sin(wavePhase) : 1;
            ctx.beginPath();
            let end = Math.ceil(p * (l.pts.length - 1));
            for (let j = 0; j <= end; j++) {
                let [x, y] = l.pts[j];
                let ripple = motion ? 0.019 * Math.sin(wavePhase + (j / (l.pts.length - 1)) * Math.PI * 4) : 0;
                let xx = 180 + (x - 180) * (breath + ripple), yy = 180 + (y - 180) * (breath + ripple);
                j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
            }
            if (l.fill && p >= 1) {
                ctx.closePath();
                ctx.fillStyle = l.fill;
                ctx.globalAlpha = 0.13;
                ctx.fill();
            }
            ctx.strokeStyle = l.color;
            ctx.globalAlpha = l.alpha * 0.1;
            ctx.lineWidth = l.width * 4;
            ctx.stroke();
            ctx.globalAlpha = l.alpha;
            ctx.lineWidth = l.width;
            ctx.stroke();
        }
        for (let i = 0; i < art.dots.length; i++) {
            let d = art.dots[i], appear = Math.max(0, Math.min(1, position - d.birth + 1));
            if (!appear)
                continue;
            let x = d.x + (motion ? 1.6 * Math.sin(t * 0.00035 + i) : 0), y = d.y + (motion ? 1.6 * Math.cos(t * 0.00029 + i) : 0);
            ctx.globalAlpha =
                d.a *
                    appear *
                    Math.max(0, (progress - 0.35) / 0.65) *
                    (motion ? 0.84 + 0.16 * Math.sin(t * 0.00045 + i * 0.37) : 1);
            let radius = d.r * (2.5 + d.depth * 2.5), glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
            glow.addColorStop(0, d.c);
            glow.addColorStop(0.28, d.c + '70');
            glow.addColorStop(1, d.c + '00');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = d.c;
            ctx.beginPath();
            ctx.arc(x, y, d.r * 0.78, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        requestAnimationFrame(frame);
    }
    range.oninput = () => {
        toggle(false);
        update(+range.value);
    };
    el.querySelector('[data-pp63speed]').onchange = () => {
        if (playing) {
            from = position;
            started = performance.now();
            holdUntil = 0;
        }
    };
    el.onclick = (e) => {
        let b = e.target.closest('button');
        if (!b)
            return;
        if (b.dataset.pp63jump) {
            toggle(false);
            update(+b.dataset.pp63jump, true);
        }
        switch (b.dataset.pp63) {
            case 'share':
                toggle(false);
                pp632Share(canvas, n);
                break;
            case 'play':
                if (rows.length)
                    toggle(!playing);
                break;
            case 'restart':
                toggle(false);
                update(0);
                if (rows.length)
                    toggle(true);
                break;
        }
    };
    update(n, true);
    requestAnimationFrame(frame);
}
export function observeArtworkScreen() {
    new MutationObserver(pp63Mount).observe(root, { childList: true });
    pp63Mount();
}
