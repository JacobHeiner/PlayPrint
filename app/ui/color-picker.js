import { esc, v61dialog } from './dom.js';
export const defaultPickerColor = '#677ca5';
const PRESETS = [
    ['Slate blue', defaultPickerColor], ['Sage', '#7a927d'], ['Clay', '#b47c67'], ['Lavender', '#9584ac'],
    ['Rose', '#b77f8d'], ['Sand', '#ae966b'], ['Teal', '#6c9895'], ['Graphite', '#767986'],
    ['Red', '#ef4444'], ['Orange', '#f97316'], ['Yellow', '#facc15'], ['Green', '#22c55e'],
    ['Cyan', '#06b6d4'], ['Blue', '#3b82f6'], ['Purple', '#a855f7'], ['Pink', '#ec4899'],
    ['Black', '#000000'], ['White', '#ffffff'],
];
export function normalizePickerHex(input) {
    const value = input.trim().toLowerCase().replace(/^#/, '');
    if (/^[0-9a-f]{6}$/.test(value))
        return '#' + value;
    if (/^[0-9a-f]{3}$/.test(value))
        return '#' + [...value].map(c => c + c).join('');
    return undefined;
}
export function pickerInk(color) {
    const hex = normalizePickerHex(color) ?? defaultPickerColor;
    const linear = (p) => p <= .04045 ? p / 12.92 : ((p + .055) / 1.055) ** 2.4;
    const light = [0.2126, 0.7152, 0.0722].reduce((total, weight, idx) => total + weight * linear(parseInt(hex.slice(idx * 2 + 1, idx * 2 + 3), 16) / 255), 0);
    return light >= Math.sqrt(.0525) - .05 ? '#000' : '#fff';
}
export function pickerWheelColor(x, y) {
    const saturation = Math.min(Math.hypot(x, y), 1);
    const hue = (Math.atan2(x, -y) * 3 / Math.PI + 6) % 6;
    const chroma = saturation;
    const between = chroma * (1 - Math.abs(hue % 2 - 1));
    const rgb = [[chroma, between, 0], [between, chroma, 0], [0, chroma, between],
        [0, between, chroma], [between, 0, chroma], [chroma, 0, between]][Math.floor(hue)];
    return '#' + rgb.map(channel => Math.round((channel + 1 - chroma) * 255).toString(16).padStart(2, '0')).join('');
}
function marker(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const max = Math.max(r, g, b), diff = max - Math.min(r, g, b);
    if (!diff)
        return [0, 0];
    const hue = max === r ? (g - b) / diff : max === g ? (b - r) / diff + 2 : (r - g) / diff + 4;
    const angle = hue * Math.PI / 3;
    return [Math.sin(angle) * diff / max, -Math.cos(angle) * diff / max];
}
const style = (color) => `--pp-color:${color};--pp-color-ink:${pickerInk(color)}`;
const chevron = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const chips = (presets, selected) => presets.map(([name, color]) => `<button type="button" class="ppColorChip" data-pp-color-choice="${color}" aria-label="${name}" title="${name}" aria-pressed="${color === selected}" style="${style(color)}"><span aria-hidden="true">✓</span></button>`).join('');
export function colorPickerMarkup(value, label) {
    const color = normalizePickerHex(value) ?? defaultPickerColor;
    return `<div class="ppColorPicker" data-pp-color-picker data-color="${color}" role="group" aria-label="${esc(label)}">
    <button type="button" class="ppColorPickerBar ppColorMore pp-button pp-button--secondary" data-pp-color-more aria-expanded="false">
      <span class="ppColorPickerLabel">${esc(label)}</span><span class="ppColorCurrent" data-pp-color-current style="${style(color)}"><span class="ppColorValue">${color.toUpperCase()}</span></span>${chevron}
    </button>
    <div class="ppColorExtra" data-pp-color-extra inert><div>
      <div class="ppColorChips">${chips(PRESETS, color)}</div>
      <button type="button" class="ppColorCustom pp-button pp-button--secondary" data-pp-color-custom>Custom Color</button>
    </div></div>
  </div>`;
}
const openPalette = new WeakMap();
export function attachColorPicker(root, onSelect) {
    const owner = root.ownerDocument;
    const current = root.querySelector('[data-pp-color-current]');
    const currentText = current.querySelector('.ppColorValue');
    const more = root.querySelector('[data-pp-color-more]');
    const extra = root.querySelector('[data-pp-color-extra]');
    const custom = root.querySelector('[data-pp-color-custom]');
    const choices = Array.from(root.querySelectorAll('[data-pp-color-choice]'));
    function setValue(input) {
        const color = normalizePickerHex(input) ?? defaultPickerColor;
        root.dataset.color = color;
        currentText.textContent = color.toUpperCase();
        current.setAttribute('style', style(color));
        for (const choice of choices)
            choice.setAttribute('aria-pressed', String(choice.dataset.ppColorChoice === color));
    }
    function select(color) {
        setValue(color);
        collapse(true);
        onSelect(color);
    }
    setValue(root.dataset.color ?? defaultPickerColor);
    choices.forEach(choice => choice.addEventListener('click', () => select(choice.dataset.ppColorChoice)));
    let panelId = 0;
    while (owner.getElementById('ppColorOptions-' + ++panelId)) { /* first available ID */ }
    extra.id = 'ppColorOptions-' + panelId;
    more.setAttribute('aria-controls', extra.id);
    function collapse(restoreFocus = true) {
        if (restoreFocus && root.isConnected)
            more.focus();
        more.setAttribute('aria-expanded', 'false');
        extra.inert = true;
        root.classList.remove('ppColorPickerExpanded');
        if (openPalette.get(owner) === closeForPeer)
            openPalette.delete(owner);
    }
    const closeForPeer = () => collapse(false);
    more.addEventListener('click', () => {
        if (more.getAttribute('aria-expanded') === 'true')
            return collapse(false);
        openPalette.get(owner)?.();
        openPalette.set(owner, closeForPeer);
        more.setAttribute('aria-expanded', 'true');
        extra.inert = false;
        root.classList.add('ppColorPickerExpanded');
    });
    root.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || extra.inert)
            return;
        event.preventDefault();
        event.stopPropagation();
        collapse();
    });
    custom.addEventListener('click', () => {
        const previous = root.dataset.color ?? defaultPickerColor;
        let proposed = previous;
        let [x, y] = marker(previous);
        const dialog = v61dialog(`<h2 class="pp-dialog__heading">Custom Color</h2>
      <div class="ppColorWheel" data-pp-color-wheel role="group" tabindex="0" aria-label="Color wheel, use arrow keys to move the pointer"><span aria-hidden="true"></span></div>
      <div class="ppColorPreviews"><div>Previous<span class="ppColorPreview" style="${style(previous)}">${previous.toUpperCase()}</span></div>
      <div>New<span class="ppColorPreview" data-pp-color-preview></span></div></div>
      <label class="ppColorHex">Hex color <input data-pp-color-hex type="text" spellcheck="false" autocapitalize="off" autocomplete="off" maxlength="7" aria-describedby="ppColorHexHint"></label>
      <small id="ppColorHexHint">Use the wheel or type a hex color, such as #677CA5.</small>
      <div class="pp-dialog__actions ppColorActions"><button type="button" class="pp-button pp-button--secondary" data-pp-color-cancel>Cancel</button>
      <button type="button" class="pp-button pp-button--primary" data-pp-color-select>Select</button></div>`);
        dialog.classList.add('pp-dialog', 'ppColorDialog');
        dialog.setAttribute('aria-label', 'Custom Color');
        const wheel = dialog.querySelector('[data-pp-color-wheel]');
        const input = dialog.querySelector('[data-pp-color-hex]');
        const next = dialog.querySelector('[data-pp-color-preview]');
        const confirm = dialog.querySelector('[data-pp-color-select]');
        const cancel = dialog.querySelector('[data-pp-color-cancel]');
        function draw(color, writeInput) {
            proposed = color;
            if (writeInput)
                input.value = color.toUpperCase();
            input.removeAttribute('aria-invalid');
            confirm.disabled = false;
            next.textContent = color.toUpperCase();
            wheel.setAttribute('aria-label', 'Color wheel, ' + color.toUpperCase() + '. Use arrow keys to move the pointer.');
            next.setAttribute('style', style(color));
            wheel.style.setProperty('--pp-wheel-x', (50 + x * 48) + '%');
            wheel.style.setProperty('--pp-wheel-y', (50 + y * 48) + '%');
        }
        function update(px, py) {
            const distance = Math.max(Math.hypot(px, py), 1);
            x = px / distance;
            y = py / distance;
            draw(pickerWheelColor(x, y), true);
        }
        function point(event) {
            const box = wheel.getBoundingClientRect();
            update((event.clientX - box.left) / (box.width / 2) - 1, (event.clientY - box.top) / (box.height / 2) - 1);
        }
        let pointer;
        wheel.addEventListener('pointerdown', event => {
            if (event.button !== 0 || pointer !== undefined)
                return;
            pointer = event.pointerId;
            wheel.setPointerCapture(pointer);
            point(event);
        });
        wheel.addEventListener('pointermove', event => { if (pointer === event.pointerId)
            point(event); });
        wheel.addEventListener('lostpointercapture', () => { pointer = undefined; });
        wheel.addEventListener('keydown', event => {
            const step = event.shiftKey ? .20 : .05;
            switch (event.key) {
                case 'ArrowLeft':
                    update(x - step, y);
                    break;
                case 'ArrowRight':
                    update(x + step, y);
                    break;
                case 'ArrowUp':
                    update(x, y - step);
                    break;
                case 'ArrowDown':
                    update(x, y + step);
                    break;
                default: return;
            }
            event.preventDefault();
        });
        input.addEventListener('input', () => {
            const color = normalizePickerHex(input.value);
            if (color) {
                [x, y] = marker(color);
                draw(color, false);
            }
            else {
                input.setAttribute('aria-invalid', 'true');
                confirm.disabled = true;
            }
        });
        input.addEventListener('keydown', event => {
            if (event.key !== 'Enter')
                return;
            event.preventDefault();
            if (!confirm.disabled)
                confirm.click();
        });
        cancel.addEventListener('click', () => dialog.close());
        confirm.addEventListener('click', () => {
            if (confirm.disabled)
                return;
            dialog.close();
            select(proposed);
        });
        dialog.addEventListener('close', () => { if (custom.isConnected)
            (extra.inert ? more : custom).focus(); });
        draw(previous, true);
        // Keeps the on-screen keyboard closed when opening the visual picker on touch devices.
        cancel.focus();
    });
    return { setValue };
}
