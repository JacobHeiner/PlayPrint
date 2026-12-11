import { designNotice } from './design-dialog.js';
import { attachColorPicker, colorPickerMarkup } from './color-picker.js';
import { v61dialog } from './dom.js';
import { pp641image } from './activity.js';
import { pp64icons, pp64svg } from './icons.js';
import { pp64avatar } from './profile.js';
export function pp645imageMenu(p, save) {
    let q = v61dialog(`<h3>Edit Photo</h3>${p.image || p.savedImage ? '<button type="button" data-edit>Adjust Photo</button>' : ''}${!p.image && p.savedImage ? '<button type="button" data-restore>Use Saved Photo</button>' : ''}<button type="button" data-upload>Upload New Photo</button><input type="file" accept="image/*" hidden><button class="ppStandaloneDismiss" data-close>Cancel</button>`);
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
            designNotice('Could not open image', 'Choose another image and try again.');
        }
    };
    let b = q.querySelector('[data-edit]');
    if (b)
        b.onclick = async () => {
            q.close();
            try {
                await pp641image(p.image || p.savedImage, save);
            }
            catch {
                designNotice('Could not open photo', 'Choose another photo and try again.');
            }
        };
    const restore = q.querySelector('[data-restore]');
    if (restore)
        restore.onclick = () => {
            save(p.savedImage);
            q.close();
        };
    q.querySelector('[data-close]').onclick = () => q.close();
}
export function pp645icon(p, refresh) {
    const fields = [['iconColor', 'Icon color', '#ffffff'], ['color', 'Background color', '#8265bd'], ['ringColor', 'Border color', p.color || '#8265bd']];
    let draft = { ...p, image: '' }, q = v61dialog(`<h3>Edit Emblem</h3><div id="pp645preview"></div><div class="pp64icons">${pp64icons()
        .map((x, i) => `<button data-symbol="${i}" aria-label="Avatar ${i + 1}">${pp64svg(x)}</button>`)
        .join('')}</div><div class="pp652palette">${fields.map(([key, label, fallback]) => `<div data-emblem-paint="${key}">${colorPickerMarkup(draft[key] || fallback, label)}</div>`).join('')}</div><div class="pp-dialog__actions"><button class="pp-button pp-button--secondary" data-cancel>Cancel</button><button class="pp-button pp-button--primary" data-save>Use Emblem</button></div>`);
    q.classList.add('pp64dialog', 'pp645icon', 'pp-dialog');
    let draw = () => {
        q.querySelector('#pp645preview').innerHTML = pp64avatar(draft);
        q.querySelectorAll('[data-symbol]').forEach((b) => {
            let on = +b.dataset.symbol === draft.icon && !draft.image;
            b.classList.toggle('chosen', on);
            b.setAttribute('aria-pressed', String(on));
        });
    };
    draw();
    for (const [key] of fields) {
        const picker = q.querySelector(`[data-emblem-paint="${key}"] [data-pp-color-picker]`);
        if (picker)
            attachColorPicker(picker, value => {
                draft[key] = value;
                draft.image = '';
                draw();
            });
    }
    q.onclick = (e) => {
        let b = e.target.closest('button');
        if (!b)
            return;
        if (b.hasAttribute('data-symbol')) {
            draft.icon = +b.dataset.symbol;
            draft.image = '';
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
