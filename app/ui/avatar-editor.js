import { designNotice } from './design-dialog.js';
import { attachColorPicker, colorPickerMarkup } from './color-picker.js';
import { hasExplicitEmblemBorder } from '../domain/emblem-defaults.js';
import { v61dialog } from './dom.js';
import { pp641image } from './activity.js';
import { emblemIcons, emblemIconId, emblemSvg, readEmblemIcon } from './emblem-icons.js';
import { normalizeEmblemLayer, readEmblemLayers, renderPublishedEmblem } from './emblem-layers.js';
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
    let layers = readEmblemLayers(p);
    if (!layers.length)
        layers = [normalizeEmblemLayer({ icon: p.icon, color: p.iconColor })];
    let selected = 0;
    let edited = false;
    const sliders = [['scale', 'Scale', 35, 160], ['rotation', 'Rotation', 0, 360],
        ['x', 'Horizontal position', -36, 36], ['y', 'Vertical position', -36, 36]];
    const q = v61dialog(`<h3>Edit Emblem</h3><div class="ppEmblemEditor"><div class="ppEmblemPreview" aria-label="Emblem preview"><div id="pp645preview"></div></div><div class="ppEmblemControls">
      <div class="ppEmblemLayerActions" role="group" aria-label="Icon layers">
        <button type="button" class="pp-button pp-button--secondary" data-layer="0">Layer 1</button><button type="button" class="pp-button pp-button--secondary" data-layer="1">Layer 2</button><button type="button" class="pp-button pp-button--secondary" data-layer-add>Add Layer</button>
        <button type="button" class="pp-button pp-button--secondary" data-layer-swap>Swap Order</button><button type="button" class="pp-button pp-button--secondary" data-layer-remove>Remove Selected</button>
      </div>
      <div class="ppEmblemOptions"><label><input type="checkbox" data-filled> Filled</label><label><input type="checkbox" data-border> Show border</label></div>
      <div class="ppEmblemTransforms" role="group" aria-label="Selected layer placement">${sliders.map(([key, label, min, max]) => `<label><span>${label}</span><output data-layer-value="${key}"></output><input type="range" data-layer-range="${key}" aria-label="${label}" min="${min}" max="${max}"></label>`).join('')}</div>
      <p class="ppEmblemHint" data-legacy>Your saved icon stays the same unless you choose a new one.</p>
      <p class="ppEmblemHint" data-recovered>Only the image was recovered. Editing starts from its fallback icon.</p>
      <div class="pp64icons" role="group" aria-label="Emblem icons">${emblemIcons.map(([id, name]) => `<button type="button" data-symbol="${id}" aria-label="${name}" title="${name}">${emblemSvg(id)}</button>`).join('')}</div>
      <div class="pp652palette">${fields.map(([key, label, fallback]) => `<div data-emblem-paint="${key}">${colorPickerMarkup(key === 'ringColor' ? ringColor : draft[key] || fallback, label)}</div>`).join('')}</div>
    </div></div><div class="pp-dialog__actions"><button type="button" class="pp-button pp-button--secondary" data-cancel>Cancel</button><button type="button" class="pp-button pp-button--primary" data-save>Use Emblem</button></div>`);
    q.classList.add('pp64dialog', 'pp645icon', 'pp-dialog');
    const preview = q.querySelector('#pp645preview');
    preview.title = 'Drag to move the selected layer, or use the position sliders';
    const fill = q.querySelector('[data-filled]');
    const showBorder = q.querySelector('[data-border]');
    const borderPicker = q.querySelector('[data-emblem-paint="ringColor"]');
    const legacy = q.querySelector('[data-legacy]');
    const recovered = q.querySelector('[data-recovered]');
    const symbols = [...q.querySelectorAll('[data-symbol]')];
    const tabs = [...q.querySelectorAll('[data-layer]')];
    const add = q.querySelector('[data-layer-add]');
    const swap = q.querySelector('[data-layer-swap]');
    const remove = q.querySelector('[data-layer-remove]');
    let updateInk;
    const ranges = sliders.map(([key]) => ({
        key, input: q.querySelector(`[data-layer-range="${key}"]`),
        output: q.querySelector(`[data-layer-value="${key}"]`),
    }));
    let paletteFilled = false;
    function place() {
        const layer = layers[selected];
        for (const { key, input, output } of ranges) {
            input.value = String(layer[key]);
            output.value = layer[key] + (key === 'rotation' ? '°' : '%');
            input.setAttribute('aria-valuetext', output.value);
        }
    }
    function drawPreview() {
        const low = layers[0];
        draft.icon = low.icon;
        if (edited)
            draft.iconColor = low.color;
        const layered = layers.length > 1 || low.scale !== 100 || low.rotation !== 0 || low.x !== 0 || low.y !== 0;
        draft.emblemLayers = layered ? layers : undefined;
        if (edited)
            draft.emblemRecoveredImage = undefined;
        preview.innerHTML = pp64avatar(draft);
        recovered.hidden = !draft.emblemRecoveredImage;
        place();
    }
    function draw() {
        const layer = layers[selected];
        const icon = readEmblemIcon(layer.icon);
        drawPreview();
        fill.disabled = !icon;
        fill.checked = icon?.filled ?? false;
        legacy.hidden = Boolean(icon);
        tabs.forEach((tab, index) => {
            tab.hidden = index >= layers.length;
            tab.setAttribute('aria-pressed', String(index === selected));
        });
        add.hidden = layers.length > 1;
        swap.hidden = remove.hidden = layers.length < 2;
        showBorder.checked = /^#[0-9a-f]{6}$/i.test(draft.ringColor || '');
        borderPicker.hidden = !showBorder.checked;
        updateInk?.(layer.color);
        symbols.forEach(b => {
            const id = +b.dataset.symbol;
            const on = id === icon?.id;
            b.classList.toggle('chosen', on);
            b.setAttribute('aria-pressed', String(on));
            if (paletteFilled !== fill.checked)
                b.innerHTML = emblemSvg(emblemIconId(id, fill.checked));
        });
        paletteFilled = fill.checked;
    }
    function changeLayer(delta, placementOnly = false) {
        edited = true;
        layers[selected] = normalizeEmblemLayer({ ...layers[selected], ...delta });
        if (placementOnly)
            drawPreview();
        else
            draw();
    }
    tabs.forEach((tab, index) => { tab.onclick = () => { if (layers[index]) {
        selected = index;
        draw();
    } }; });
    add.onclick = () => {
        if (layers.length > 1)
            return;
        layers.push(normalizeEmblemLayer({ icon: 124, scale: 55, x: 18, y: 18 }));
        selected = 1;
        edited = true;
        draw();
        tabs[1].focus();
    };
    swap.onclick = () => {
        if (layers.length < 2)
            return;
        layers = layers.slice().reverse();
        selected = 1 - selected;
        edited = true;
        draw();
    };
    remove.onclick = () => {
        if (layers.length < 2)
            return;
        layers.splice(selected, 1);
        selected = 0;
        edited = true;
        draw();
        tabs[0].focus();
    };
    fill.onchange = () => {
        const icon = readEmblemIcon(layers[selected].icon);
        if (icon)
            changeLayer({ icon: emblemIconId(icon.id, fill.checked) });
    };
    showBorder.onchange = () => {
        edited = true;
        draft.ringColor = showBorder.checked ? ringColor : 'transparent';
        draw();
    };
    symbols.forEach(b => {
        b.onclick = () => changeLayer({ icon: emblemIconId(+b.dataset.symbol, fill.checked) });
    });
    for (const { key, input } of ranges)
        input.oninput = () => changeLayer({ [key]: Number(input.value) }, true);
    let drag;
    preview.onpointerdown = event => {
        if (event.button !== 0 || drag)
            return;
        const size = preview.querySelector('.pp64avatar')?.getBoundingClientRect().width;
        if (!size || !event.target.closest('.pp64avatar'))
            return;
        const { x, y } = layers[selected];
        drag = { pointer: event.pointerId, x, y, startX: event.clientX, startY: event.clientY, size };
        preview.setPointerCapture(event.pointerId);
    };
    preview.onpointermove = event => {
        if (drag?.pointer !== event.pointerId)
            return;
        const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
        if (Math.hypot(dx, dy) < 2)
            return;
        changeLayer({ x: drag.x + 100 * dx / drag.size, y: drag.y + 100 * dy / drag.size }, true);
    };
    preview.onlostpointercapture = () => { drag = undefined; };
    for (const [key] of fields) {
        const picker = q.querySelector(`[data-emblem-paint="${key}"] [data-pp-color-picker]`);
        if (!picker)
            continue;
        const { setValue } = attachColorPicker(picker, value => {
            if (key === 'iconColor') {
                changeLayer({ color: value });
                return;
            }
            edited = true;
            draft[key] = value;
            if (key === 'ringColor')
                ringColor = value;
            draw();
        });
        if (key === 'iconColor')
            updateInk = setValue;
    }
    q.querySelector('[data-cancel]').onclick = () => q.close();
    const save = q.querySelector('[data-save]');
    save.onclick = async () => {
        save.disabled = true;
        q.querySelector('.ppEmblemEditor').inert = true;
        try {
            if (draft.emblemLayers?.length)
                await renderPublishedEmblem(draft, draft.emblemLayers);
            if (!q.open)
                return;
            if (p.image)
                draft.savedImage = p.image;
            if (draft.ringColor !== undefined)
                draft.emblemSavedRingColor = ringColor;
            Object.assign(p, draft);
            refresh();
            q.close();
        }
        catch {
            designNotice('Could not prepare emblem', 'Try saving again. Your previous avatar hasn’t changed.');
        }
        finally {
            save.disabled = false;
            q.querySelector('.ppEmblemEditor').inert = false;
        }
    };
    draw();
}
