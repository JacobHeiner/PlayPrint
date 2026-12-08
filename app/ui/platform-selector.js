import { normalizePlayPlatform, validPlayPlatformOptions } from '../domain/play-platform.js';
import { gameMetadataFor } from '../services/catalog.js';
import { esc } from './dom.js';
export { platformContextLabel } from '../domain/play-platform.js';
const selector = '[data-play-platform]';
const bound = new WeakSet();
export function platformSelector(gameId, selected, label = 'Played on...') {
    const selectedName = normalizePlayPlatform(selected);
    const meta = gameMetadataFor(gameId);
    const names = meta?.platformDetails?.length ? meta.platformDetails.map(platform => platform.name) : meta?.platforms;
    const choices = validPlayPlatformOptions(names, selectedName);
    return '<details class="ppPlayPlatform" data-play-platform data-platform-empty-label="' + esc(label) + '"><summary class="tag">' +
        '<span data-platform-label>' + esc(selectedName ?? label) + '</span><span class="ppPlatformChevron" aria-hidden="true"></span></summary>' +
        '<input type="hidden" data-platform-value value="' + esc(selectedName ?? '') + '">' +
        '<div class="ppPlatformChoices" aria-label="Choose a platform">' +
        ['', ...choices].map(value => '<button type="button" data-platform-choice="' + esc(value) + '" aria-pressed="' +
            (value === (selectedName ?? '')) + '">' + esc(value || 'No platform') + '</button>').join('') +
        '</div></details>';
}
export function readPlatformSelection(host) {
    return normalizePlayPlatform(host.querySelector('[data-platform-value]')?.value);
}
export function bindPlatformSelector(host, onChange) {
    for (const details of host.querySelectorAll(selector)) {
        if (bound.has(details))
            continue;
        bound.add(details);
        const input = details.querySelector('[data-platform-value]');
        const summary = details.querySelector('summary');
        const label = details.querySelector('[data-platform-label]');
        const fallback = details.dataset.platformEmptyLabel || 'Played on...';
        details.addEventListener('click', event => {
            const target = event.target instanceof Element ? event.target.closest('[data-platform-choice]') : null;
            if (!target || !details.contains(target))
                return;
            event.stopPropagation();
            const next = normalizePlayPlatform(target.dataset.platformChoice);
            const previous = normalizePlayPlatform(input.value);
            input.value = next ?? '';
            label.textContent = next ?? fallback;
            details.querySelectorAll('[data-platform-choice]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.platformChoice === input.value)));
            details.open = false;
            summary.focus({ preventScroll: true });
            if (next !== previous)
                onChange?.(next);
        });
        details.addEventListener('keydown', event => {
            if (event.key === 'Escape' && details.open) {
                event.preventDefault();
                event.stopPropagation();
                details.open = false;
                summary.focus({ preventScroll: true });
            }
        });
        details.addEventListener('focusout', event => { if (!details.contains(event.relatedTarget))
            details.open = false; });
    }
}
