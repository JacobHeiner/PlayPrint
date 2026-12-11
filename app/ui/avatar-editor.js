import { designNotice } from './design-dialog.js';
import { attachColorPicker, colorPickerMarkup } from './color-picker.js';
import { hasExplicitEmblemBorder } from '../domain/emblem-defaults.js';
import { v61dialog } from './dom.js';
import { pp641image } from './activity.js';
import { emblemIcons, emblemIconId, emblemSvg, readEmblemIcon } from './emblem-icons.js';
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
    const draft = { ...p, image: '' };
    // Suggest the icon's color only when the owner has no saved border choice.
    // The correction is applied on Use Emblem + Save Profile, never on viewing.
    if (!hasExplicitEmblemBorder(p.ringColor))
        draft.ringColor = p.iconColor || '#ffffff';
    const border = p.ringColor === 'transparent' ? p.emblemSavedRingColor : p.ringColor;
    let ringColor = /^#[0-9a-f]{6}$/i.test(border || '') ? border : (p.iconColor || '#ffffff');
    const fields = [['iconColor', 'Icon color', '#ffffff'], ['color', 'Background color', '#8265bd'], ['ringColor', 'Border color', ringColor]];
    const q = v61dialog(`<h3>Edit Emblem</h3><div class="ppEmblemEditor"><div class="ppEmblemPreview" aria-label="Emblem preview"><div id="pp645preview"></div></div><div class="ppEmblemControls">
      <div class="ppEmblemOptions"><label><input type="checkbox" data-filled> Filled</label><label><input type="checkbox" data-border> Show border</label></div>
      <p class="ppEmblemHint" data-legacy>Your saved emblem stays as it is until you select a new icon.</p>
      <div class="pp64icons" role="group" aria-label="Emblem icons">${emblemIcons.map(([id, name]) => `<button type="button" data-symbol="${id}" aria-label="${name}" title="${name}">${emblemSvg(id)}</button>`).join('')}</div>
      <div class="pp652palette">${fields.map(([key, label, fallback]) => `<div data-emblem-paint="${key}">${colorPickerMarkup(key === 'ringColor' ? ringColor : draft[key] || fallback, label)}</div>`).join('')}</div>
    </div></div><div class="pp-dialog__actions"><button type="button" class="pp-button pp-button--secondary" data-cancel>Cancel</button><button type="button" class="pp-button pp-button--primary" data-save>Use Emblem</button></div>`);
    q.classList.add('pp64dialog', 'pp645icon', 'pp-dialog');
    const preview = q.querySelector('#pp645preview');
    const fill = q.querySelector('[data-filled]');
    const showBorder = q.querySelector('[data-border]');
    const borderPicker = q.querySelector('[data-emblem-paint="ringColor"]');
    const legacy = q.querySelector('[data-legacy]');
    const symbols = [...q.querySelectorAll('[data-symbol]')];
    let paletteFilled = false;
    const draw = () => {
        const icon = readEmblemIcon(draft.icon);
        preview.innerHTML = pp64avatar(draft);
        fill.disabled = !icon;
        fill.checked = icon?.filled ?? false;
        legacy.hidden = Boolean(icon);
        showBorder.checked = /^#[0-9a-f]{6}$/i.test(draft.ringColor || '');
        borderPicker.hidden = !showBorder.checked;
        symbols.forEach(b => {
            const id = +b.dataset.symbol;
            const on = id === icon?.id;
            b.classList.toggle('chosen', on);
            b.setAttribute('aria-pressed', String(on));
            if (paletteFilled !== fill.checked)
                b.innerHTML = emblemSvg(emblemIconId(id, fill.checked));
        });
        paletteFilled = fill.checked;
    };
    fill.onchange = () => {
        const icon = readEmblemIcon(draft.icon);
        if (icon)
            draft.icon = emblemIconId(icon.id, fill.checked);
        draw();
    };
    showBorder.onchange = () => {
        draft.ringColor = showBorder.checked ? ringColor : 'transparent';
        draw();
    };
    symbols.forEach(b => {
        b.onclick = () => { draft.icon = emblemIconId(+b.dataset.symbol, fill.checked); draw(); };
    });
    for (const [key] of fields) {
        const picker = q.querySelector(`[data-emblem-paint="${key}"] [data-pp-color-picker]`);
        if (picker)
            attachColorPicker(picker, value => {
                draft[key] = value;
                if (key === 'ringColor')
                    ringColor = value;
                draw();
            });
    }
    q.querySelector('[data-cancel]').onclick = () => q.close();
    q.querySelector('[data-save]').onclick = () => {
        if (p.image)
            draft.savedImage = p.image;
        if (draft.ringColor !== undefined)
            draft.emblemSavedRingColor = ringColor;
        Object.assign(p, draft);
        refresh();
        q.close();
    };
    draw();
}
