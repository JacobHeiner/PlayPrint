import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

globalThis.document ??= { querySelector: () => null };
const { cartridgeLoading } = await import('../app/ui/cartridge-loading.js');

test('cartridge loader uses the loading label and keeps the approved loop phase', () => {
  const html = cartridgeLoading('Loading community reviews');
  assert.match(html, /<text x="170" y="267"[^>]*>LOADING<\/text>/);
  assert.doesNotMatch(html, />PLAYPRINT<\/text>/);
  assert.match(html, /--pp6112-phase-start:-3\.45s/);
  assert.equal((html.match(/4\.6s/g) || []).length, 6);
  assert.match(html, /animation-delay:calc\(var\(--pp6112-phase-start\) \+ \.035s\)/);
  assert.match(html, /animation-delay:calc\(var\(--pp6112-phase-start\) \+ \.07s\)/);
});

test('each cartridge loader instance keeps distinct SVG animation identifiers', () => {
  const first = cartridgeLoading();
  const second = cartridgeLoading();
  const firstClip = first.match(/clip-path="url\(#([^)]*)\)"/)?.[1];
  const secondClip = second.match(/clip-path="url\(#([^)]*)\)"/)?.[1];
  assert.ok(firstClip);
  assert.ok(secondClip);
  assert.notEqual(firstClip, secondClip);
});

test('both cartridge sizes use the official symbol and keep the machine visible when motion is reduced', () => {
  const standard = cartridgeLoading('Loading community reviews');
  const mini = cartridgeLoading('Loading feed...', 'mini');
  for (const html of [standard, mini]) {
    assert.match(html, /<image href="\.\/assets\/playprint-symbol\.png"/);
    assert.doesNotMatch(html, /M160 94V115L180 104Z/);
    assert.match(html, /@media\(prefers-reduced-motion:reduce\).*machine\{animation:none\}/);
    assert.match(html, /--pp6112-phase-start:-3\.45s/);
  }
  assert.match(mini, /class="pp6112mini" role="status"/);
  assert.match(mini, /<span>Loading feed\.\.\.<\/span>/);
  assert.doesNotMatch(mini, /<text\b|class="pp6112loader"/);
});

test('exit fades never surface a hidden startup prepaint', async () => {
  const { prepareLoadingExit } = await import('../app/ui/cartridge-loading.js');
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.document.documentElement = { classList: { contains: () => false } };
  const prepaint = { closest: () => null, cloneNode: () => assert.fail('hidden loader was cloned') };
  prepareLoadingExit(prepaint, { width: 340, height: 310 })();
});


test('Home mounts and refreshes without a second full-size startup cartridge', async () => {
  const { homeFeedPending, homePagePending } = await import('../app/ui/cartridge-loading.js');
  assert.match(homeFeedPending, /role="status"[\s\S]*ppHomeConnectPlug[\s\S]*Connecting to the feed…/);
  assert.doesNotMatch(homeFeedPending, /pp6112loader/);
  const source = name => readFileSync(new URL('../app/' + name, import.meta.url), 'utf8');
  assert.match(source('ui/feed.js'), /id="pp652feed">\$\{homeFeedPending\}/);
  assert.match(source('services/community-feed.js'), /cards \|\| \(!cache.loaded && !showError\s*\? homeFeedPending/);
  assert.match(homeFeedPending, /ppPullRefreshConsole[\s\S]*playprint-symbol\.png[\s\S]*ppPullRefreshPlug[\s\S]*ppPullRefreshCheck/);
  assert.match(homePagePending, /Loading more activity/);
  assert.match(source('ui/feed.js'), /id="pp652feed">\$\{homeFeedPending\}<\/div><div data-home-page-loading hidden>/);
  assert.match(source('services/community-feed.js'), /slot\.innerHTML = homePagePending/);
  assert.doesNotMatch(source('services/community-feed.js'), /shellnav|ppHomePageIndicator/);
  assert.match(source('ui/auth-screen.js'), /if \(!screen.querySelector\('\.pp650checking \.pp6112loader'\)\)/);
  assert.match(source('services/auth.js'), /await startupDeadline\(waitForInitialHomeFeed, initialPageMs\)/);
});
