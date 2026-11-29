import { canonical, pp653Meta } from '../services/catalog.js';
import { gameTitle, pp654Cover } from './game-artwork.js';
import { pp653Credit } from './game-search.js';
import { readPref, writePref } from '../services/preferences.js';
import { pp64pick, pp64update } from './activity.js';
import { esc } from './dom.js';
import { pp64current } from './profile.js';
import { render } from './shell.js';
import { v6cover, v6game } from './tier-lists.js';
export function pp654Backlog() {
    let a = readPref('playprint.backlog.v1', []);
    return Array.isArray(a) ? a.map((x) => (typeof x === 'string' ? x : x.gameId || x.id)).filter(Boolean) : [];
}
function pp656Move(id, delta) {
    let a = pp654Backlog(), i = a.indexOf(id), j = i + delta;
    if (i < 0 || j < 0 || j >= a.length)
        return;
    [a[i], a[j]] = [a[j], a[i]];
    writePref('playprint.backlog.v1', a);
    let y = window.scrollY;
    render();
    window.scrollTo(0, y);
}
export function pp654BacklogPage() {
    let a = pp654Backlog(), sort = readPref('playprint.backlogSort', 'priority');
    if (sort === 'title')
        a.sort((x, y) => v6game(x).name.localeCompare(v6game(y).name));
    if (sort === 'release') {
        const released = (id) => pp653Meta.get(id)?.released || pp653Meta.get(canonical(v6game(id).name))?.released || '9999';
        a.sort((x, y) => released(x).localeCompare(released(y)));
    }
    if (sort === 'added') {
        let dates = readPref('playprint.backlogDates', {});
        a.sort((x, y) => (dates[y] || 0) - (dates[x] || 0));
    }
    return ('<div class="pp656backlog"><div class="row"><strong>' +
        a.length +
        ' games</strong><button data-656pick>Add Game</button></div><label>Sort <select id="pp656sort">' +
        [
            ['priority', 'My Priority'],
            ['title', 'Title'],
            ['release', 'Release Date'],
            ['added', 'Date Added'],
        ]
            .map(([k, n]) => '<option value="' + k + '" ' + (sort === k ? 'selected' : '') + '>' + n + '</option>')
            .join('') +
        '</select></label>' +
        a
            .map((id, i) => {
            let game = v6game(id), st = pp64current().find((x) => x.gameId === id)?.status;
            return ('<article class="pp64post pp656backrow" draggable="' +
                (sort === 'priority') +
                '" data-656drag="' +
                esc(id) +
                '"><div class="row"><button class="pp656coverbutton" data-654open="' +
                esc(id) +
                '">' +
                pp654Cover(game.id, game.name) +
                '</button><div style="flex:1"><strong>' +
                gameTitle(game.id, game.name) +
                '</strong><small style="display:block">' +
                esc(st || 'Waiting to play') +
                '</small></div>' +
                (sort === 'priority'
                    ? '<button data-656move="-1" data-id="' +
                        esc(id) +
                        '" aria-label="Move up">↑</button><button data-656move="1" data-id="' +
                        esc(id) +
                        '" aria-label="Move down">↓</button>'
                    : '') +
                '</div><div class="pp656backactions">' +
                [
                    ['Playing', st === 'Paused' ? 'Resume' : 'Start'],
                    ['Paused', 'Pause'],
                    ['Dropped', 'Stop'],
                    ['Completed', 'Complete'],
                ]
                    .map(([k, n]) => '<button data-656state="' + k + '" data-id="' + esc(id) + '">' + n + '</button>')
                    .join('') +
                '<button data-656remove="' +
                esc(id) +
                '" aria-label="Remove from backlog">×</button></div></article>');
        })
            .join('') +
        (a.length ? pp653Credit() : '<p class="muted">No backlog games yet.</p>') +
        '</div>');
}
export function pp656Add(id) {
    let a = pp654Backlog();
    if (!a.includes(id)) {
        writePref('playprint.backlog.v1', [...a, id]);
        let dates = readPref('playprint.backlogDates', {});
        dates[id] = Date.now();
        writePref('playprint.backlogDates', dates);
    }
}
let pp656Drag = null;
export function pp644backlog(a, ids) {
    let saved = readPref('playprint.backlog.v1', []);
    if (!Array.isArray(saved))
        saved = [];
    let list = a.filter((x) => !ids.includes(x.id) && saved.some((y) => (typeof y === 'string' ? y : y.gameId || y.id) === x.id));
    return `<details class="pp644backlog"><summary>Backlog Games (${list.length})</summary>${list.length ? '<div class="pp642covers">' + list.map((x) => `<button data-game="${esc(x.id)}">${v6cover(x.id)}<small>${gameTitle(x.id, x.name)}</small></button>`).join('') + '</div>' : '<p class="muted">No backlog games yet.</p>'}</details>`;
}
export function attachBacklogHandlers() {
    document.addEventListener('change', (e) => {
        if (e.target.id === 'pp656sort') {
            writePref('playprint.backlogSort', e.target.value);
            render();
        }
    });
    document.addEventListener('dragstart', (e) => {
        let b = e.target.closest('[data-656drag]');
        if (b?.draggable) {
            pp656Drag = b.dataset['656drag'];
            e.dataTransfer.setData('text/plain', pp656Drag);
        }
    });
    document.addEventListener('dragover', (e) => {
        if (pp656Drag && e.target.closest('[data-656drag]'))
            e.preventDefault();
    });
    document.addEventListener('drop', (e) => {
        let b = e.target.closest('[data-656drag]');
        if (!b || !pp656Drag)
            return;
        e.preventDefault();
        let a = pp654Backlog(), i = a.indexOf(pp656Drag), j = a.indexOf(b.dataset['656drag']);
        if (i >= 0 && j >= 0) {
            a.splice(i, 1);
            a.splice(j, 0, pp656Drag);
            writePref('playprint.backlog.v1', a);
            render();
        }
        pp656Drag = null;
    });
    document.addEventListener('dragend', () => (pp656Drag = null));
    document.addEventListener('click', (e) => {
        let b = e.target.closest('[data-656pick],[data-656move],[data-656state],[data-656remove]');
        if (!b)
            return;
        e.stopImmediatePropagation();
        if (b.hasAttribute('data-656pick'))
            pp64pick((id) => {
                pp656Add(id);
                render();
            });
        else if (b.dataset['656move'])
            pp656Move(b.dataset.id, +b.dataset['656move']);
        else if (b.dataset['656state'])
            pp64update(b.dataset.id, null, b.dataset['656state']);
        else {
            writePref('playprint.backlog.v1', pp654Backlog().filter((x) => x !== b.dataset['656remove']));
            render();
        }
    }, true);
}
