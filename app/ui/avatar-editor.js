import { designConfirm, designNotice } from './design-dialog.js';
import { attachColorPicker, colorPickerMarkup } from './color-picker.js';
import { clearedEmblemFields, hasExplicitEmblemBorder } from '../domain/emblem-defaults.js';
import { esc, v61dialog } from './dom.js';
import { pp641image } from './activity.js';
import { emblemShapeGroups, canonicalGhostId, emblemIconId, emblemLibraryChoice, emblemLibraryThumbnail, emblemSvg, readEmblemIcon } from './emblem-icons.js';
import { emblemBorderCircle, layerArtwork, normalizeEmblemLayer, readEmblemBorderThickness, readEmblemLayers, renderPublishedEmblem } from './emblem-layers.js';
import { pp64icons, pp64svg } from './icons.js';
import { attachEmblemGestures } from './emblem-gestures.js';
import { emblemControlIcon, emblemRotationArrow } from './emblem-editor-controls.js';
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
const layerLimit = 4;
const validInk = (value, fallback) => /^#[0-9a-f]{6}$/i.test(value || '') ? value : fallback;
const outline = '<defs><clipPath id="ppEmblemOutlineClip"><rect x="-4" y="-4" width="108" height="108"/></clipPath></defs>' +
    '<g clip-path="url(#ppEmblemOutlineClip)"><rect data-emblem-outline fill="none" vector-effect="non-scaling-stroke"/></g>';
const handle = (name) => '<g data-emblem-handle="' + name + '">' +
    (name === 'rotate'
        ? '<circle r="8" class="ppEmblemHandleHit"/><circle r="4.6" class="ppEmblemHandleFace"/><path d="' +
            emblemRotationArrow + '" transform="translate(-3.45 -3.45) scale(.2875)" class="ppEmblemHandleArrow"/>'
        : '<rect x="-7" y="-7" width="14" height="14" class="ppEmblemHandleHit"/><rect x="-1.85" y="-1.85" width="3.7" height="3.7" rx=".4" class="ppEmblemHandleFace"/>') + '</g>';
const thumbnail = (id) => emblemSvg(id) || pp64svg(pp64icons()[id] || pp64icons()[0]);
const legacyNames = ['Ghost', 'Crossed swords', 'Shield', 'Game controller', 'Robot', 'Rocket', 'Crown', 'Flame',
    'Moon', 'Gem', 'Cat', 'Skull', 'Bird', 'Lightning bolt', 'Mountain', 'Compass', 'Puzzle piece', 'Fish',
    'Cherry', 'Sword', 'Eye', 'Coffee cup', 'Anchor', 'Bird'];
const nameOf = (id) => readEmblemIcon(id)?.name || legacyNames[id] || 'Saved emblem shape';
export function pp645icon(p, refresh) {
    const draft = { ...p, image: '' };
    const saved = readEmblemLayers(p);
    const first = normalizeEmblemLayer({
        icon: p.icon ?? canonicalGhostId,
        color: validInk(p.iconColor, '#ffffff'),
    });
    let nextKey = 0;
    const shapes = (saved.length ? saved : [first]).map(layer => ({ key: nextKey++, layer }));
    let selected = shapes[0].key;
    let editedShape = false;
    let editedColors = false;
    const hasSavedEmblem = !p.emblemCleared && (saved.length > 0 || typeof p.icon === 'number' || !!p.emblemRecoveredImage);
    const hasRecovered = !saved.length && !!p.emblemRecoveredImage;
    draft.color = validInk(p.color, '#8265bd');
    if (!hasExplicitEmblemBorder(p.ringColor))
        draft.ringColor = validInk(p.iconColor, '#ffffff');
    let borderColor = validInk(p.ringColor === 'transparent' ? p.emblemSavedRingColor : p.ringColor, validInk(p.iconColor, '#ffffff'));
    const q = v61dialog(`<h3 id="ppEmblemTitle">Edit Emblem</h3>
    <div class="ppEmblemEditor">
      <div class="ppEmblemPreview" id="pp645preview" aria-label="Emblem preview">
        <div class="ppEmblemDisk"><svg viewBox="0 0 100 100" aria-hidden="true" data-emblem-art></svg>
          <img alt="Saved emblem" data-emblem-recovered hidden><svg viewBox="0 0 100 100" aria-hidden="true" data-emblem-ring-preview hidden></svg></div>
        <svg viewBox="0 0 100 100" aria-hidden="true" class="ppEmblemGuides" data-emblem-guides></svg>
      </div>
      <p class="ppEmblemHint muted">Use the thumbnails to switch shapes or tap empty space to deselect. Drag to move, pinch or pull a corner to resize, and drag the round handle to rotate.</p>
      <p class="ppEmblemHint muted" data-emblem-recovery-note hidden>Your saved emblem image is intact. If you edit it, you’ll start from its fallback shape.</p>
      <div class="ppEmblemToolbar" role="group" aria-label="Emblem shapes">
        <button type="button" class="pp-button pp-button--secondary ppEmblemTile" data-emblem-add aria-label="Add shape" title="Add shape">${emblemControlIcon('add')}</button>
      </div>
      <section class="ppEmblemSection" aria-labelledby="ppSelectedShape">
        <h4 id="ppSelectedShape">Selected Shape</h4>
        <p class="ppEmblemHint muted" data-no-selected hidden>Tap a shape or its thumbnail to edit it.</p>
        <div class="ppEmblemSelected" data-shape-controls>
          <div class="ppEmblemStyles" role="group" aria-label="Fill style">
            <button type="button" class="pp-button pp-button--secondary" data-emblem-fill="outline">Outline</button>
            <button type="button" class="pp-button pp-button--secondary" data-emblem-fill="filled">Filled</button>
          </div>
          ${colorPickerMarkup(first.color, 'Shape color')}
          <div class="ppEmblemOrder" role="group" aria-label="Layer actions">
            <button type="button" class="pp-button pp-button--secondary" data-emblem-back title="Send backward" aria-label="Send backward">${emblemControlIcon('backward')}<span>Backward</span></button>
            <button type="button" class="pp-button pp-button--secondary" data-emblem-forward title="Bring forward" aria-label="Bring forward">${emblemControlIcon('forward')}<span>Forward</span></button>
            <button type="button" class="pp-button pp-button--secondary" data-emblem-precision aria-expanded="false" aria-controls="ppEmblemPrecision"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20M2 12h20m-5-3 3 3-3 3M7 9l-3 3 3 3m2-8 3-3 3 3m-6 10 3 3 3-3"/></svg><span>Move</span></button>
            <button type="button" class="pp-button pp-button--destructive" data-emblem-delete title="Delete shape" aria-label="Delete shape">${emblemControlIcon('delete')}<span>Delete</span></button>
          </div>
          <div class="ppEmblemPrecision" id="ppEmblemPrecision" hidden>
            <div class="ppEmblemPrecisionHead"><h4>Precision controls</h4><button type="button" class="pp-button pp-button--secondary" data-precision="reset">Reset</button><button type="button" class="ppCardClose" data-precision="close" aria-label="Close precision controls"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12m0-12L6 18"/></svg></button></div>
            <div class="ppEmblemPrecisionBody">
              <div class="ppEmblemNudge" role="group" aria-label="Position">${[['left', '‹'], ['up', '⌃'], ['down', '⌄'], ['right', '›'], ['center', '⊕']].map(([key, label]) => `<button type="button" class="pp-button pp-button--secondary" data-precision="${key}" aria-label="${key === 'center' ? 'Center shape' : 'Move ' + key}">${label}</button>`).join('')}</div>
              <div class="ppEmblemPrecisionSliders">
                <label>Size <output data-size-value></output><input type="range" min="35" max="160" step="1" data-precision-size></label>
                <label>Rotation <output data-rotation-value></output><input type="range" min="-180" max="180" step="1" data-precision-rotation></label>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section class="ppEmblemSection" aria-labelledby="ppEmblemAppearance">
        <h4 id="ppEmblemAppearance">Emblem Appearance</h4>
        <div class="ppEmblemAppearance">
          ${colorPickerMarkup(draft.color, 'Background color')}
          ${colorPickerMarkup(borderColor, 'Border color')}
          <label class="ppEmblemBorder"><span>Show border</span><input type="checkbox" data-emblem-border></label>
          <label class="ppEmblemBorder" data-emblem-thickness-row><span>Border thickness</span><input type="range" min="1" max="14" value="${readEmblemBorderThickness(p.emblemBorderThickness) ?? 5}" data-emblem-thickness></label>
          ${hasSavedEmblem ? '<button type="button" class="pp-button pp-button--destructive" data-delete-saved>Delete saved emblem</button>' : ''}
        </div>
      </section>
    </div>
    <div class="pp-dialog__actions"><button type="button" class="pp-button pp-button--secondary" data-cancel>Cancel</button>
      <button type="button" class="pp-button pp-button--primary" data-save>Use Emblem</button></div>`);
    q.classList.add('pp64dialog', 'pp645icon', 'pp-dialog');
    q.setAttribute('aria-labelledby', 'ppEmblemTitle');
    const get = (selector) => q.querySelector(selector);
    const editor = get('.ppEmblemEditor');
    const preview = get('#pp645preview');
    const disk = get('.ppEmblemDisk');
    const art = get('[data-emblem-art]');
    const recoveredImage = get('[data-emblem-recovered]');
    const recoveryNote = get('[data-emblem-recovery-note]');
    const guides = get('[data-emblem-guides]');
    const toolbar = get('.ppEmblemToolbar');
    const add = get('[data-emblem-add]');
    const back = get('[data-emblem-back]');
    const forward = get('[data-emblem-forward]');
    const remove = get('[data-emblem-delete]');
    const controls = get('[data-shape-controls]');
    const empty = get('[data-no-selected]');
    const border = get('[data-emblem-border]');
    const thickness = get('[data-emblem-thickness]');
    const thicknessRow = get('[data-emblem-thickness-row]');
    const ringPreview = get('[data-emblem-ring-preview]');
    const fills = [...q.querySelectorAll('[data-emblem-fill]')];
    const picker = [...q.querySelectorAll('[data-pp-color-picker]')];
    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const byKey = new Map();
    const groups = new Map();
    for (const node of [art, guides])
        node.setAttribute('focusable', 'false');
    const index = () => shapes.findIndex(shape => shape.key === selected);
    const focused = () => shapes[index()];
    const useRecovered = () => hasRecovered && !editedShape && !editedColors;
    const animate = (node, frames, ms) => reduced() || !node.animate ? undefined :
        node.animate(frames, { duration: ms, easing: 'cubic-bezier(.22,.61,.36,1)' });
    if (hasRecovered && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(p.emblemRecoveredImage || ''))
        recoveredImage.src = p.emblemRecoveredImage;
    function paintAppearance() {
        const recovery = useRecovered();
        recoveryNote.hidden = recoveredImage.hidden = !recovery;
        art.style.visibility = recovery ? 'hidden' : '';
        disk.style.backgroundColor = draft.color;
        const width = readEmblemBorderThickness(draft.emblemBorderThickness);
        border.checked = draft.ringColor !== 'transparent';
        thicknessRow.hidden = !border.checked;
        ringPreview.toggleAttribute('hidden', !border.checked || width === undefined);
        disk.style.setProperty('--pp-emblem-ring', width === undefined ? validInk(draft.ringColor, 'transparent') : 'transparent');
        ringPreview.style.color = validInk(draft.ringColor, 'transparent');
        const stroke = width === undefined ? '' : String(width);
        if (ringPreview.dataset.width !== stroke) {
            ringPreview.dataset.width = stroke;
            ringPreview.innerHTML = width === undefined ? '' : emblemBorderCircle(width);
        }
    }
    function paintGuides(appear = false) {
        const entry = focused();
        if (!entry) {
            guides.replaceChildren();
            return;
        }
        if (!guides.childElementCount)
            guides.innerHTML = outline + [handle('resize'), handle('resize'), handle('resize'), handle('rotate')].join('');
        const { x, y, scale, rotation } = entry.layer;
        const signed = rotation > 180 ? rotation - 360 : rotation;
        get('[data-precision-size]').value = String(scale);
        get('[data-precision-rotation]').value = String(signed);
        get('[data-size-value]').value = scale + '%';
        get('[data-rotation-value]').value = signed + '°';
        const cx = 50 + x, cy = 50 + y, radius = scale * .3;
        const angle = rotation * Math.PI / 180;
        const frame = guides.querySelector('[data-emblem-outline]');
        frame.setAttribute('x', String(cx - radius));
        frame.setAttribute('y', String(cy - radius));
        frame.setAttribute('width', String(radius * 2));
        frame.setAttribute('height', String(radius * 2));
        frame.setAttribute('transform', `rotate(${rotation} ${cx} ${cy})`);
        const clamp = (value) => Math.min(101, Math.max(-1, value));
        const corners = [[-radius, -radius], [-radius, radius], [radius, radius], [radius, -radius]];
        guides.querySelectorAll('[data-emblem-handle]').forEach((node, i) => {
            const [hx, hy] = corners[i];
            node.setAttribute('transform', `translate(${clamp(cx + hx * Math.cos(angle) - hy * Math.sin(angle))} ${clamp(cy + hx * Math.sin(angle) + hy * Math.cos(angle))})`);
        });
        if (appear)
            animate(guides, [{ opacity: 0 }, { opacity: 1 }], 150);
    }
    function paintArt() {
        art.innerHTML = shapes.map(({ key, layer }) => layerArtwork([layer]).replace('<g color=', '<g data-emblem-hit="' + key + '" color=')).join('');
        groups.clear();
        art.querySelectorAll('[data-emblem-hit]').forEach(node => {
            groups.set(Number(node.dataset.emblemHit), node);
            const shapeSvg = node.querySelector('svg');
            if (!shapeSvg)
                return;
            for (const path of [...shapeSvg.querySelectorAll('path,circle,rect,line,polyline,polygon')].filter(node => !node.closest('defs'))) {
                const target = path.cloneNode(false);
                target.setAttribute('class', 'ppEmblemShapeHit');
                shapeSvg.prepend(target);
            }
        });
    }
    function select(key, fromToolbar = false) {
        if (key === selected)
            return;
        selected = key;
        paintToolbar();
        paintControls();
        paintGuides(true);
        if (fromToolbar && key !== null)
            byKey.get(key)?.focus({ preventScroll: true });
    }
    function paintToolbar(newKey) {
        let previous = add;
        for (const { key, layer } of shapes) {
            let button = byKey.get(key);
            if (!button) {
                button = document.createElement('button');
                button.type = 'button';
                button.className = 'pp-button pp-button--secondary ppEmblemTile';
                button.dataset.emblemShape = String(key);
                button.onclick = () => select(key);
                byKey.set(key, button);
            }
            if (button.dataset.icon !== String(layer.icon)) {
                button.dataset.icon = String(layer.icon);
                button.innerHTML = thumbnail(layer.icon);
            }
            const name = nameOf(layer.icon);
            button.setAttribute('aria-label', name);
            button.title = name;
            button.style.setProperty('--pp-emblem-thumb', layer.color);
            button.setAttribute('aria-pressed', String(key === selected));
            // Keep existing nodes in place on selection/color edits so focus and
            // pointer state survive. Reorder only when the actual layer order changes.
            let after = previous.nextElementSibling;
            while (after?.hasAttribute('data-emblem-exit'))
                after = after.nextElementSibling;
            if (after !== button)
                toolbar.insertBefore(button, after);
            previous = button;
            if (key === newKey)
                animate(button, [{ opacity: 0, scale: '.85' }, { opacity: 1, scale: '1' }], 220);
        }
        add.disabled = shapes.length >= layerLimit;
    }
    const color = attachColorPicker(picker[0], value => {
        const shape = focused();
        if (shape)
            change(shape.key, { color: value });
    });
    attachColorPicker(picker[1], value => {
        editedColors = true;
        draft.color = value;
        paintAppearance();
    });
    attachColorPicker(picker[2], value => {
        editedColors = true;
        borderColor = value;
        if (border.checked)
            draft.ringColor = value;
        paintAppearance();
    });
    function paintControls() {
        const i = index();
        const entry = shapes[i];
        controls.hidden = !entry;
        empty.hidden = !!entry;
        if (!entry)
            return;
        const symbol = readEmblemIcon(entry.layer.icon);
        color.setValue(entry.layer.color);
        for (const button of fills) {
            const requested = button.dataset.emblemFill === 'filled';
            button.disabled = !symbol && requested;
            button.setAttribute('aria-pressed', String(requested === (symbol?.filled ?? false)));
        }
        back.disabled = i === 0;
        forward.disabled = i === shapes.length - 1;
        remove.disabled = shapes.length === 1;
    }
    function change(key, delta) {
        const entry = shapes.find(shape => shape.key === key);
        if (!entry)
            return;
        const limitCenter = (value) => Math.max(-48, Math.min(48, value));
        const next = normalizeEmblemLayer({ ...entry.layer, ...delta,
            ...(delta.x === undefined ? {} : { x: limitCenter(delta.x) }),
            ...(delta.y === undefined ? {} : { y: limitCenter(delta.y) }),
        });
        if (Object.keys(next).every(k => next[k] === entry.layer[k]))
            return;
        const old = entry.layer;
        entry.layer = next;
        editedShape = true;
        if (old.icon !== next.icon || old.color !== next.color) {
            paintArt();
            paintToolbar();
            paintControls();
        }
        else {
            groups.get(key)?.setAttribute('transform', `translate(${50 + next.x} ${50 + next.y}) rotate(${next.rotation}) scale(${next.scale / 40}) translate(-12 -12)`);
        }
        paintAppearance();
        paintGuides();
    }
    const cleanup = attachEmblemGestures(preview, {
        coordinateTarget: disk,
        current: () => { const entry = focused(); return entry ? { index: entry.key, layer: entry.layer } : null; },
        select: key => select(key),
        change,
    });
    q.addEventListener('close', cleanup, { once: true });
    for (const button of fills)
        button.onclick = () => {
            const entry = focused();
            const symbol = readEmblemIcon(entry?.layer.icon);
            if (entry && symbol)
                change(entry.key, { icon: emblemIconId(symbol.id, button.dataset.emblemFill === 'filled') });
        };
    border.onchange = () => {
        editedColors = true;
        draft.ringColor = border.checked ? borderColor : 'transparent';
        paintAppearance();
    };
    thickness.oninput = () => {
        editedColors = true;
        draft.emblemBorderThickness = thickness.valueAsNumber;
        paintAppearance();
    };
    const deleteSaved = q.querySelector('[data-delete-saved]');
    if (deleteSaved)
        deleteSaved.onclick = async () => {
            if (!await designConfirm('Delete saved emblem?', 'Your saved photo won’t change. If you don’t have one, your profile will use the default avatar. Save Profile to apply this change.', 'Delete emblem', true) || !q.open)
                return;
            Object.assign(p, clearedEmblemFields(p));
            refresh();
            q.close();
        };
    const precision = get('#ppEmblemPrecision');
    const move = get('[data-emblem-precision]');
    move.onclick = () => {
        precision.hidden = !precision.hidden;
        move.setAttribute('aria-expanded', String(!precision.hidden));
    };
    precision.onclick = event => {
        const entry = focused();
        const action = event.target.closest('[data-precision]')?.dataset.precision;
        if (action === 'close') {
            move.click();
            move.focus({ preventScroll: true });
            return;
        }
        if (!entry || !action)
            return;
        const { x, y } = entry.layer;
        const moves = {
            left: { x: x - 1 }, right: { x: x + 1 }, up: { y: y - 1 }, down: { y: y + 1 }, center: { x: 0, y: 0 },
            reset: { x: 0, y: 0, scale: 100, rotation: 0 },
        };
        if (moves[action])
            change(entry.key, moves[action]);
    };
    precision.oninput = event => {
        const entry = focused(), input = event.target;
        if (!entry || !(input instanceof HTMLInputElement))
            return;
        if (input.hasAttribute('data-precision-size'))
            change(entry.key, { scale: input.valueAsNumber });
        if (input.hasAttribute('data-precision-rotation'))
            change(entry.key, { rotation: (input.valueAsNumber + 360) % 360 });
    };
    function shift(step) {
        const from = index(), target = from + step;
        if (from < 0 || target < 0 || target >= shapes.length)
            return;
        const active = document.activeElement;
        const entry = shapes.splice(from, 1)[0];
        shapes.splice(target, 0, entry);
        editedShape = true;
        paintArt();
        paintToolbar();
        paintControls();
        paintAppearance();
        paintGuides();
        if (active instanceof HTMLButtonElement && active.disabled)
            byKey.get(entry.key)?.focus({ preventScroll: true });
    }
    back.onclick = () => shift(-1);
    forward.onclick = () => shift(1);
    remove.onclick = () => {
        const i = index(), entry = shapes[i];
        if (!entry || shapes.length === 1 || remove.disabled)
            return;
        const button = byKey.get(entry.key);
        const before = new Map(shapes.map(shape => [shape.key, byKey.get(shape.key).getBoundingClientRect().left]));
        const gap = button.getBoundingClientRect().width + 8;
        shapes.splice(i, 1);
        byKey.delete(entry.key);
        editedShape = true;
        selected = shapes[Math.min(i, shapes.length - 1)].key;
        button.setAttribute('data-emblem-exit', '');
        const ending = animate(button, [{ opacity: 1, scale: '1', marginInlineEnd: '0px' }, { opacity: 0, scale: '.8', marginInlineEnd: `-${gap}px` }], 220);
        button.disabled = true;
        button.setAttribute('aria-hidden', 'true');
        if (ending)
            void ending.finished.catch(() => { }).then(() => button.remove());
        else
            button.remove();
        paintArt();
        paintToolbar();
        paintControls();
        paintAppearance();
        paintGuides(true);
        for (const shape of shapes) {
            const tile = byKey.get(shape.key);
            const dx = before.get(shape.key) - tile.getBoundingClientRect().left;
            if (Math.abs(dx) > 1)
                animate(tile, [{ translate: `${dx}px 0` }, { translate: '0 0' }], 220);
        }
        byKey.get(selected)?.focus({ preventScroll: true });
    };
    add.onclick = () => {
        if (shapes.length >= layerLimit)
            return;
        const menu = v61dialog(`<div class="ppCardDialogHead"><h3 id="ppAddEmblemTitle">Add a Shape</h3><button type="button" class="ppCardClose" data-close aria-label="Close shape library"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12m0-12L6 18"/></svg></button></div><div class="ppEmblemLibrary">${emblemShapeGroups.flatMap(group => group.shapes).map(shape => {
            const id = emblemLibraryChoice(shape.id);
            const name = nameOf(id);
            return `<button type="button" class="pp-button pp-button--secondary ppEmblemTile" data-emblem-preset="${id}" title="${esc(name)}" aria-label="${esc(name)}">${emblemLibraryThumbnail(id)}</button>`;
        }).join('')}</div>`);
        menu.classList.add('pp-dialog', 'ppEmblemLibraryDialog');
        menu.setAttribute('aria-labelledby', 'ppAddEmblemTitle');
        let added;
        menu.addEventListener('close', () => {
            (added === undefined ? add : byKey.get(added))?.focus({ preventScroll: true });
        }, { once: true });
        menu.onclick = event => {
            const button = event.target.closest('button');
            if (!button)
                return;
            if (button.hasAttribute('data-close')) {
                menu.close();
                return;
            }
            if (!button.dataset.emblemPreset || shapes.length >= layerLimit)
                return;
            const [x, y] = [[0, 0], [17, 14], [-16, 14], [0, -19]][shapes.length];
            const dark = parseInt(draft.color.slice(1), 16);
            const lightBackground = .2126 * (dark >> 16) + .7152 * ((dark >> 8) & 255) + .0722 * (dark & 255) > 155;
            added = nextKey++;
            shapes.push({ key: added, layer: normalizeEmblemLayer({ icon: Number(button.dataset.emblemPreset),
                    color: lightBackground ? '#171717' : '#ffffff', scale: 66, x, y }) });
            selected = added;
            editedShape = true;
            paintArt();
            paintToolbar(added);
            paintControls();
            paintAppearance();
            paintGuides(true);
            menu.close();
        };
    };
    const save = get('[data-save]');
    get('[data-cancel]').onclick = () => q.close();
    save.onclick = async () => {
        save.disabled = true;
        editor.inert = true;
        try {
            const layers = shapes.map(shape => shape.layer);
            if (editedShape || (hasRecovered && editedColors) || draft.emblemBorderThickness !== undefined || p.emblemCleared) {
                draft.icon = layers[0].icon;
                draft.iconColor = layers[0].color;
                draft.emblemLayers = layers;
                draft.emblemRecoveredImage = undefined;
            }
            if (draft.emblemLayers?.length)
                await renderPublishedEmblem(draft, draft.emblemLayers);
            if (!q.open)
                return;
            if (p.image)
                draft.savedImage = p.image;
            draft.emblemCleared = false;
            draft.emblemSavedRingColor = borderColor;
            Object.assign(p, draft);
            refresh();
            q.close();
        }
        catch {
            designNotice('Could not prepare emblem', 'Try saving again. Your previous avatar hasn’t changed.');
        }
        finally {
            save.disabled = false;
            editor.inert = false;
        }
    };
    paintArt();
    paintToolbar();
    paintControls();
    paintAppearance();
    paintGuides(true);
}
