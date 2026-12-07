import { v61dialog } from './dom.js';
import { pp641image } from './activity.js';
import { pp64icons, pp64svg, pp645hex } from './icons.js';
import { pp64avatar } from './profile.js';
const palette = [
    '#f5eaea',
    '#eac8c8',
    '#e29c9c',
    '#e46767',
    '#f42525',
    '#e00606',
    '#a50d0d',
    '#6c1313',
    '#3f1212',
    '#1d0c0c',
    '#f5f0ea',
    '#ead9c8',
    '#e2bf9c',
    '#e4a667',
    '#f48c25',
    '#e07306',
    '#a5590d',
    '#6c4013',
    '#3f2912',
    '#1d140c',
    '#f5f5ea',
    '#eaeac8',
    '#e2e29c',
    '#e4e467',
    '#f4f425',
    '#e0e006',
    '#a5a50d',
    '#6c6c13',
    '#3f3f12',
    '#1d1d0c',
    '#f0f5ea',
    '#d9eac8',
    '#bfe29c',
    '#a6e467',
    '#8cf425',
    '#73e006',
    '#59a50d',
    '#406c13',
    '#293f12',
    '#141d0c',
    '#eaf5ea',
    '#c8eac8',
    '#9ce29c',
    '#67e467',
    '#25f425',
    '#06e006',
    '#0da50d',
    '#136c13',
    '#123f12',
    '#0c1d0c',
    '#eaf5f0',
    '#c8ead9',
    '#9ce2bf',
    '#67e4a6',
    '#25f48c',
    '#06e073',
    '#0da559',
    '#136c40',
    '#123f29',
    '#0c1d14',
    '#eaf5f5',
    '#c8eaea',
    '#9ce2e2',
    '#67e4e4',
    '#25f4f4',
    '#06e0e0',
    '#0da5a5',
    '#136c6c',
    '#123f3f',
    '#0c1d1d',
    '#eaf0f5',
    '#c8d9ea',
    '#9cbfe2',
    '#67a6e4',
    '#258cf4',
    '#0673e0',
    '#0d59a5',
    '#13406c',
    '#12293f',
    '#0c141d',
    '#eaeaf5',
    '#c8c8ea',
    '#9c9ce2',
    '#6767e4',
    '#2525f4',
    '#0606e0',
    '#0d0da5',
    '#13136c',
    '#12123f',
    '#0c0c1d',
    '#f0eaf5',
    '#d9c8ea',
    '#bf9ce2',
    '#a667e4',
    '#8c25f4',
    '#7306e0',
    '#590da5',
    '#40136c',
    '#29123f',
    '#140c1d',
    '#f5eaf5',
    '#eac8ea',
    '#e29ce2',
    '#e467e4',
    '#f425f4',
    '#e006e0',
    '#a50da5',
    '#6c136c',
    '#3f123f',
    '#1d0c1d',
    '#f5eaf0',
    '#eac8d9',
    '#e29cbf',
    '#e467a6',
    '#f4258c',
    '#e00673',
    '#a50d59',
    '#6c1340',
    '#3f1229',
    '#1d0c14',
    '#ffffff',
    '#e3e3e3',
    '#c6c6c6',
    '#aaaaaa',
    '#8e8e8e',
    '#717171',
    '#555555',
    '#393939',
    '#1c1c1c',
    '#000000',
    '#e5e1da',
    '#b5b5b5',
    '#747780',
    '#41454d',
    '#202329',
    '#bd7777',
    '#c28f76',
    '#c6aa72',
    '#b4b780',
    '#859b72',
    '#668f80',
    '#70a5a0',
    '#719daf',
    '#728cb5',
    '#777fa8',
    '#9584b3',
    '#b18ca9',
    '#c59ca4',
    '#a48d7c',
    '#796b61',
];
function swatchButtons() {
    return palette
        .map((color) => `<button data-swatch="${color}" style="background:${color}" aria-label="${color}"></button>`)
        .join('');
}
export function pp645imageMenu(p, save) {
    let q = v61dialog(`<h3>Edit Image</h3>${p.image || p.savedImage ? '<button data-edit>Adjust Current Image</button>' : ''}<button data-upload>Upload New Image</button><input type="file" accept="image/*" hidden><button class="ppStandaloneDismiss" data-close>Cancel</button>`);
    q.classList.add('pp64dialog', 'pp652image');
    let f = q.querySelector('input');
    q.querySelector('[data-upload]').onclick = () => f.click();
    f.onchange = async () => {
        let file = f.files[0];
        if (!file)
            return;
        q.close();
        try {
            await pp641image(file, save);
        }
        catch {
            alert('Could not open image.');
        }
    };
    let b = q.querySelector('[data-edit]');
    if (b)
        b.onclick = () => {
            q.close();
            pp641image(p.image || p.savedImage, save);
        };
    q.querySelector('[data-close]').onclick = () => q.close();
}
export function pp645icon(p, refresh) {
    let draft = { ...p, image: '' }, q = v61dialog(`<h3>Icon Editor</h3><div id="pp645preview"></div><div class="pp64icons">${pp64icons()
        .map((x, i) => `<button data-symbol="${i}" aria-label="Avatar ${i + 1}">${pp64svg(x)}</button>`)
        .join('')}</div><div class="pp652palette"><div class="pp658colorrow"><button data-target="iconColor" aria-expanded="false">Icon<span class="pp658dot"></span><span class="pp658chev">⌄</span></button><div class="pp652swatches" hidden>${swatchButtons()}</div></div><div class="pp658colorrow"><button data-target="color" aria-expanded="false">Background<span class="pp658dot"></span><span class="pp658chev">⌄</span></button><div class="pp652swatches" hidden>${swatchButtons()}</div></div><div class="pp658colorrow"><button data-target="ringColor" aria-expanded="false">Border<span class="pp658dot"></span><span class="pp658chev">⌄</span></button><div class="pp652swatches" hidden>${swatchButtons()}</div></div></div>${p.savedImage || p.image ? '<button data-restore>Use Saved Image</button>' : ''}<div class="v626buttons"><button data-cancel>Cancel</button><button class="pp64primary" data-save>Save Icon</button></div>`);
    q.classList.add('pp64dialog', 'pp645icon');
    let target = '';
    let draw = () => {
        q.querySelectorAll('[data-target]').forEach((b) => {
            let k = b.dataset.target, on = k === target;
            b.setAttribute('aria-expanded', String(on));
            b.nextElementSibling.hidden = !on;
            b.querySelector('.pp658dot').style.background = pp645hex(draft[k] || (k === 'ringColor' ? draft.color : '#ffffff'));
        });
        q.querySelectorAll('[data-swatch]').forEach((b) => {
            let on = b.dataset.swatch.toLowerCase() === String((target && draft[target]) || '').toLowerCase();
            b.classList.toggle('chosen', on);
            b.setAttribute('aria-pressed', String(on));
        });
        q.querySelector('#pp645preview').innerHTML = pp64avatar(draft);
        q.querySelectorAll('[data-symbol]').forEach((b) => {
            let on = +b.dataset.symbol === draft.icon && !draft.image;
            b.classList.toggle('chosen', on);
            b.setAttribute('aria-pressed', String(on));
        });
    };
    draw();
    q.querySelectorAll('[data-color]').forEach((b) => (b.oninput = () => {
        draft[b.dataset.color] = b.value;
        draft.image = '';
        draw();
    }));
    q.onclick = (e) => {
        let b = e.target.closest('button');
        if (!e.target.closest('.pp652palette') && target) {
            target = '';
            draw();
        }
        if (!b)
            return;
        if (b.dataset.target) {
            target = target === b.dataset.target ? '' : b.dataset.target;
            draw();
        }
        if (b.dataset.swatch) {
            draft[target] = b.dataset.swatch;
            draft.image = '';
            draw();
        }
        if (b.hasAttribute('data-symbol')) {
            draft.icon = +b.dataset.symbol;
            draft.image = '';
            draw();
        }
        if (b.hasAttribute('data-restore')) {
            draft.image = p.savedImage || p.image;
            draw();
        }
        if (b.hasAttribute('data-cancel'))
            q.close();
        if (b.hasAttribute('data-save')) {
            if (p.image)
                draft.savedImage = p.image;
            Object.assign(p, draft);
            refresh();
            q.close();
        }
    };
}
