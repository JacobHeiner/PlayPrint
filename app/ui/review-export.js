import { bonus, displayEarned, displayGroups, groups, score, tier } from '../domain/scoring.js';
import { reviewSession } from '../state/review-session.js';
import { pp63Stage } from './artwork.js';
import { root, v61dialog } from './dom.js';
import { pp64profile } from './profile.js';
import { fmt, getReviewForSharing } from './reviews.js';
import { ppDrawBrand } from './shell.js';
async function pp633ReviewShare(source = reviewSession.d) {
    let x = JSON.parse(JSON.stringify(source)), c = document.createElement('canvas');
    c.width = 1080;
    c.height = 960;
    let ctx = c.getContext('2d'), dark = document.documentElement.dataset.theme !== 'light', fg = dark ? '#f4f4f4' : '#202020', bg = dark ? '#202020' : '#f5f5f5';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 960);
    ctx.textAlign = 'center';
    ctx.fillStyle = fg;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('REVIEW COMPLETE', 540, 78);
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(x.name, 540, 145, 980);
    ctx.font = 'bold 150px sans-serif';
    ctx.fillText(fmt(score(x)), 540, 345);
    ctx.font = 'bold 42px sans-serif';
    ctx.fillStyle = tier(score(x)) === 'S' ? '#d6a72b' : fg;
    ctx.fillText(tier(score(x)) + ' Tier', 540, 405);
    let z = displayGroups(x), total = z.reduce((a, v) => a + v.earned, 0), angle = -Math.PI / 2;
    ctx.lineWidth = 65;
    ctx.strokeStyle = '#858585';
    ctx.beginPath();
    ctx.arc(290, 615, 120, 0, Math.PI * 2);
    ctx.stroke();
    z.forEach((v, i) => {
        let next = Math.min(1.5 * Math.PI, angle + (Math.max(0, Math.min(100, v.earned)) / 100) * Math.PI * 2);
        if (next <= angle)
            return;
        ctx.strokeStyle = groups[i].color;
        ctx.beginPath();
        ctx.arc(290, 615, 120, angle, next);
        ctx.stroke();
        angle = next;
    });
    ctx.textAlign = 'left';
    ctx.fillStyle = fg;
    ctx.font = '24px sans-serif';
    ctx.fillText(x.deep ? 'Weighted contributions' : 'Overall rating distribution', 500, 510);
    groups.forEach((q, i) => {
        ctx.fillStyle = q.color;
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText(q.name, 500, 565 + i * 65);
        ctx.fillStyle = fg;
        ctx.textAlign = 'right';
        ctx.fillText(String(displayEarned(x)[i]), 970, 565 + i * 65);
        ctx.textAlign = 'left';
    });
    if (bonus(x)) {
        ctx.fillStyle = '#d6a72b';
        ctx.fillText('★'.repeat(bonus(x)) + '  Bonus +' + bonus(x), 500, 775);
    }
    let load = (src) => new Promise((resolve) => {
        if (!src)
            return resolve(null);
        let im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = src;
        setTimeout(() => resolve(null), 2500);
    });
    await ppDrawBrand(ctx, 1080, 830, 2, load);
    c.toBlob((b) => {
        if (!b)
            return;
        let file = new File([b], x.name.replace(/[^a-z0-9 ]/gi, '') + ' review.png', { type: 'image/png' });
        let url = URL.createObjectURL(file), q = v61dialog(`<h3>Preview your review</h3><img src="${url}" alt="Review image"><div class="v626buttons"><button data-cancel>Cancel</button><button data-save>Save Image</button><button data-share>Share</button></div>`);
        q.classList.add('v625sheet', 'v626preview');
        q.querySelector('[data-cancel]').onclick = () => q.close();
        q.querySelector('[data-save]').onclick = () => {
            let a = document.createElement('a');
            a.href = url;
            a.download = file.name;
            a.click();
        };
        q.querySelector('[data-share]').onclick = async () => {
            try {
                if (navigator.canShare?.({ files: [file] })) {
                    await navigator.share({ files: [file] });
                    return;
                }
            }
            catch (e) {
                if (e.name === 'AbortError')
                    return;
            }
            q.querySelector('[data-save]').click();
        };
        q.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 30000));
    }, 'image/png');
}
export async function pp632Share(canvas, n) {
    let c = document.createElement('canvas');
    c.width = 1440;
    c.height = 1700;
    let ctx = c.getContext('2d');
    ctx.fillStyle = '#070d19';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(pp64profile().name, 720, 65);
    ctx.drawImage(canvas, 0, 90, 1440, 1440);
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(pp63Stage(n) + ' · ' + n + ' reviews', 720, 1560);
    await ppDrawBrand(ctx, 1440, 1600, 2, (src) => new Promise((resolve) => {
        let im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = src;
    }));
    c.toBlob((blob) => {
        if (!blob)
            return;
        let file = new File([blob], 'My PlayPrint.png', { type: 'image/png' }), url = URL.createObjectURL(file), q = v61dialog(`<h3>Preview your PlayPrint</h3><img src="${url}" alt="PlayPrint preview"><div class="v626buttons"><button data-cancel>Cancel</button><button data-save>Save Image</button><button data-share>Share</button></div>`);
        q.classList.add('v625sheet', 'v626preview');
        q.querySelector('[data-cancel]').onclick = () => q.close();
        q.querySelector('[data-save]').onclick = () => {
            let a = document.createElement('a');
            a.href = url;
            a.download = file.name;
            a.click();
        };
        q.querySelector('[data-share]').onclick = async () => {
            if (navigator.canShare?.({ files: [file] })) {
                try {
                    await navigator.share({ files: [file] });
                }
                catch (e) {
                    if (e.name !== 'AbortError')
                        q.querySelector('[data-save]').click();
                }
            }
            else
                q.querySelector('[data-save]').click();
        };
        q.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 30000));
    }, 'image/png');
}
export function attachReviewExport() {
    root.addEventListener('click', (e) => {
        const target = e.target.closest('[data-pp633share], [data-pp633share-review]');
        if (target) {
            e.stopImmediatePropagation();
            const review = target.dataset['pp633shareReview'] ? getReviewForSharing(target.dataset['pp633shareReview']) : undefined;
            if (target.dataset['pp633shareReview'] && !review)
                return;
            pp633ReviewShare(review).catch(() => {
                let q = v61dialog('<h3>Unable to prepare image</h3><button data-cancel>Close</button>');
                q.querySelector('button').onclick = () => q.close();
            });
        }
    }, true);
}
