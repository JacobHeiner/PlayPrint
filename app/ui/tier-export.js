import { readPref } from '../services/preferences.js';
import { pp666Info, pp666Resolve } from './game-artwork.js';
import { v61dialog } from './dom.js';
import { ppDrawBrand } from './shell.js';
import { v6colors, v6game } from './tier-lists.js';
export async function v626image(x) {
    const rows = Object.keys(v6colors), cols = 8, w = 1100, heights = rows.map((t) => Math.max(1, Math.ceil((x.tiers[t] || []).length / cols)) * 150), canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = 230 + heights.reduce((a, b) => a + b, 0);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#171717';
    ctx.fillRect(0, 0, w, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText(x.name, w / 2, 55, w - 50);
    ctx.font = '22px sans-serif';
    ctx.fillText('Made by ' + (x.authorName || readPref('playprint.profileName', 'Your profile')), w / 2, 90, w - 50);
    const load = async (src) => {
        if (!src)
            return null;
        try {
            let im = new Image();
            im.crossOrigin = 'anonymous';
            im.src = src;
            await Promise.race([im.decode(), new Promise((_, reject) => setTimeout(reject, 4500))]);
            return im;
        }
        catch {
            return null;
        }
    };
    let ids = Object.values(x.tiers).flat(), covers = new Map(await Promise.all([...new Set(ids)].map(async (id) => [
        id,
        await load(pp666Info(id).url || (await pp666Resolve(id, pp666Info(id).name))),
    ])));
    let y = 120;
    rows.forEach((t, i) => {
        let h = heights[i];
        ctx.fillStyle = '#292929';
        ctx.fillRect(15, y, w - 30, h - 4);
        ctx.fillStyle = v6colors[t];
        ctx.fillRect(15, y, 88, h - 4);
        ctx.fillStyle = '#111';
        ctx.font = 'bold 48px sans-serif';
        ctx.fillText(t, 59, y + h / 2 + 16);
        (x.tiers[t] || []).forEach((id, j) => {
            let px = 113 + (j % cols) * 121, py = y + Math.floor(j / cols) * 150 + 5, im = covers.get(id);
            ctx.fillStyle = '#414141';
            ctx.fillRect(px, py, 112, 140);
            if (im) {
                let r = Math.min(112 / im.width, 140 / im.height);
                ctx.drawImage(im, px + (112 - im.width * r) / 2, py + (140 - im.height * r) / 2, im.width * r, im.height * r);
            }
            else {
                ctx.fillStyle = '#ddd';
                ctx.font = '24px sans-serif';
                ctx.fillText('🎮', px + 56, py + 48);
                ctx.font = '14px sans-serif';
                let name = v6game(id).name, words = name.split(' '), line = '', yy = py + 72;
                for (let word of words) {
                    if (ctx.measureText(line + ' ' + word).width > 102 && line) {
                        ctx.fillText(line, px + 56, yy, 102);
                        yy += 17;
                        line = '';
                    }
                    if (yy > py + 125)
                        break;
                    line += (line ? ' ' : '') + word;
                }
                if (yy <= py + 125)
                    ctx.fillText(line, px + 56, yy, 102);
            }
        });
        y += h;
    });
    await ppDrawBrand(ctx, w, y + 22, 2.5, load);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob)
        throw Error('Image export failed');
    return new File([blob], x.name + '.png', { type: 'image/png' });
}
export async function v625exportPreview(file, name, share) {
    let supported = false;
    try {
        supported = !!('share' in navigator && navigator.canShare?.({ files: [file] }));
    }
    catch { }
    if (share && supported) {
        try {
            await navigator.share({ files: [file], title: name });
            return;
        }
        catch (e) {
            if (e.name === 'AbortError')
                return;
            if (e.name === 'NotAllowedError') {
                let d = v61dialog('<h3>Share tier list</h3><p>Your image is ready.</p><div class="v626buttons"><button data-cancel>Cancel</button><button data-share>Share</button></div>');
                d.querySelector('[data-cancel]').onclick = () => d.close();
                d.querySelector('[data-share]').onclick = async () => {
                    try {
                        await navigator.share({ files: [file], title: name });
                        d.close();
                    }
                    catch (e) {
                        if (e.name !== 'AbortError') {
                            d.close();
                            v625exportPreview(file, name, false);
                        }
                    }
                };
                return;
            }
        }
    }
    let url = URL.createObjectURL(file), dlg = v61dialog(`<div class="v626handle"></div><h3>Preview your tier list</h3>${share ? '<p>Native sharing unavailable. Save the image instead.</p>' : ''}<img src="${url}" alt="Tier list preview"><p>Would you like to save this image?</p><div class="v626buttons"><button data-cancel>Cancel</button><button data-save>Save Image</button></div>`);
    dlg.classList.add('v625sheet', 'v626preview');
    dlg.querySelector('[data-cancel]').onclick = () => dlg.close();
    dlg.querySelector('[data-save]').onclick = () => {
        let a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        document.body.append(a);
        a.click();
        a.remove();
        dlg.close();
    };
    dlg.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 30000));
}
