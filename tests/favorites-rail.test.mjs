import { strict as assert } from 'node:assert';
import { test } from 'node:test';

const documentHandlers = new Map();
const root = { addEventListener() {} };
globalThis.document = {
  querySelector() { return root; },
  createElement() { return { getContext() { return null; } }; },
  addEventListener(type, listener, options) {
    const handlers = documentHandlers.get(type) || [];
    handlers.push({ listener, capture: options === true || !!options?.capture });
    documentHandlers.set(type, handlers);
  },
};
globalThis.IntersectionObserver = class {};
globalThis.matchMedia = () => ({ matches: true });
globalThis.window = { history: {}, location: { href: "https://fixture.invalid/", search: "", pathname: "/" } };
const { session } = await import('../app/services/runtime.js');
const { loadGameCatalog } = await import("../app/services/catalog.js");
const { favoritesKey, writePref } = await import('../app/services/preferences.js');
const { attachFavoritesEditor, favoriteView } = await import('../app/ui/favorites.js');
const { attachCarouselControls } = await import('../app/ui/carousel-controls.js');
const prefs = new Map();
session.storage = { read: key => prefs.get(key) || null, write: (key, value) => prefs.set(key, value) };
loadGameCatalog();
const favorites = Array.from({ length: 8 }, (_, index) => `igdb:${90000 + index}`);
favorites[3] = { id: favorites[3], name: 'Favorite with custom art', cover: 'https://example.com/cover.png' };
attachFavoritesEditor();

function emit(type, event) {
  for (const handler of [...(documentHandlers.get(type) || [])].sort((a, b) => b.capture - a.capture)) {
    handler.listener(event);
    if (event.stopped) break;
  }
  return event;
}

test('favorites browse as one ordered rail without changing cover IDs or public permissions', () => {
  assert.equal(writePref(favoritesKey, favorites), true);
  const owner = favoriteView();
  const visitor = favoriteView(favorites, false);
  for (const html of [owner, visitor]) {
    assert.match(html, /class="ppProfileShelfRail"[^>]*tabindex="0"/);
    assert.doesNotMatch(html, /class="favorites-row"/);
    assert.deepEqual([...html.matchAll(/data-656game="([^"]+)"/g)].map(match => match[1]),
      favorites.map(favorite => typeof favorite === 'string' ? favorite : favorite.id));
    assert.match(html, /data-favorite-custom src="https:\/\/example\.com\/cover\.png"/);
  }
  assert.match(owner, /data-favorite-edit/);
  assert.match(owner, /data-favorite-hold="edit"/);
  assert.match(visitor, /data-favorite-hold="view"/);
  assert.doesNotMatch(visitor, /data-favorites-owner|data-favorite-edit|data-favorite-remove/);
  assert.equal(favoriteView([], false), '');
});

test('the same owner editor still opens all eight slots in two rows', () => {
  const section = {
    isConnected: true,
    getBoundingClientRect: () => ({ height: 100 }),
    getAnimations: () => [],
    querySelector: () => null,
    querySelectorAll: () => [],
    toggleAttribute() {},
  };
  const edit = {
    dataset: { favoriteEdit: '' },
    closest: () => section,
  };
  emit('click', { detail: 1, target: { closest: selector => selector === 'button' ? edit : null } });
  assert.equal([...section.innerHTML.matchAll(/class="favorites-row"/g)].length, 2);
  assert.equal([...section.innerHTML.matchAll(/data-favorite-cover="(\d+)"/g)].length, 8);
  assert.equal([...section.innerHTML.matchAll(/data-favorite-remove="(\d+)"/g)].length, 8);
  assert.match(section.innerHTML, /data-favorite-confirm/);
  assert.doesNotMatch(section.innerHTML, /ppProfileShelfRail/);
  assert.deepEqual(JSON.parse(prefs.get(favoritesKey)), favorites, 'opening the editor does not save changes');
});

test('horizontal shelf swipes cannot open a game; a new tap or keyboard click still can', () => {
  const captured = new Map();
  globalThis.Element = class TestElement {};
  globalThis.ResizeObserver = class { observe() {} };
  globalThis.MutationObserver = class { observe() {} };
  globalThis.getComputedStyle = () => ({ overflowX: 'auto' });
  window.addEventListener = (name, fn) => { captured.set(name, fn); };
  const fake = () => Object.assign(new Element(), {
    setAttribute() {}, getAttribute() { return null; }, removeAttribute() {}, addEventListener() {},
    append() {}, before() {}, closest() { return null; },
  });
  document.createElement = fake;
  const rail = Object.assign(fake(), { scrollLeft:0,clientWidth:380,scrollWidth:800,dataset:{},isConnected:true });
  root.querySelectorAll = () => [rail];
  attachCarouselControls(root);
  const target = Object.assign(fake(), { closest: selector => selector === '[data-carousel-rail]' ? rail : null });
  const pointer = (type,x,y) => captured.get(type)({
    type,target,isPrimary:true,pointerType:'touch',pointerId:1,button:0,clientX:x,clientY:y,
  });
  const click = detail => {
    const event = {
      target,detail,prevented:false,stopped:false,
      preventDefault() { this.prevented=true; }, stopImmediatePropagation() { this.stopped=true; },
    };
    captured.get('click')(event);
    return event.stopped ? event : emit('click',event);
  };
  pointer('pointerdown', 90, 50);
  pointer('pointermove', 26, 52);
  pointer('pointerup', 26, 52);
  assert.equal(click(0).prevented, false, 'keyboard activation remains available');
  const swipeClick = click(1);
  assert.equal(swipeClick.prevented, true);
  assert.equal(swipeClick.stopped, true);

  pointer('pointerdown', 26, 52);
  pointer('pointerup', 26, 52);
  assert.equal(click(1).prevented, false);

  pointer('pointerdown', 26, 52);
  rail.scrollLeft = 15;
  pointer('pointercancel', 26, 52);
  assert.equal(click(1).prevented, true, 'also suppress a trailing click after the browser claims the native pan');
});
