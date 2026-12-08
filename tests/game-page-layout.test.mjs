import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(new URL('../app/ui/discovery.js', import.meta.url), 'utf8');
const start = source.indexOf('function gamePlatforms(');
const end = source.indexOf('export function observeGameDetails(', start);
assert.ok(start >= 0 && end > start);
const buildGamePage = new Function('deps', `
  const { platformIcons, esc, catalogCanonicalId, pp64currentDisplay, pp64mark, navigation,
    gameMetadataFor, gameReviewsFor, reviewLibrary, pp654Backlog, personalGameScore, v6collections, ico,
    gameTitle, formatGameRelease, pp666Info, pp654Cover, scoreStyle, fmt, v623svg, cartridgeLoading } = deps;
  ${source.slice(start, end).replaceAll('export function', 'function')}
  return { pp654GamePage, paintGameMetadata };
`);
const esc = s => String(s).replace(/[<>&"]/g, c => ({'<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;'}[c]));
const id = 'igdb:123';
const game = { id, name: 'Very long game title <edition>', meta: {} };

function fixture({ meta, current = [], reviews = [], saved = [], collections = [] } = {}) {
  return buildGamePage({
    navigation: { pp654Game: game, pp654Tab: 'Global' },
    platformIcons: items => items.map(name => ({name, mark:'X'})), esc,
    catalogCanonicalId: id => id === 'game:known-alias' ? 'igdb:123' : id,
    pp64currentDisplay: () => current, pp64mark: status => '<i data-label="' + esc(status) + '"></i>',
    gameMetadataFor: () => meta, gameReviewsFor: () => reviews, reviewLibrary: { library: [] },
    pp654Backlog: () => saved, personalGameScore: reviews => reviews.length ? 92 : null,
    v6collections: collections, ico: name => '<svg data-icon="' + name + '"></svg>',
    gameTitle: (_id, name) => '<span class="gameTitleText">' + esc(name) + '</span>',
    formatGameRelease: date => date, pp666Info: () => ({ url: '/exact-cover.jpg' }),
    pp654Cover: () => '<span class="pp654cover"><img src="/exact-cover.jpg"></span>',
    scoreStyle: () => 'background:green', fmt: n => String(n), v623svg: icon => '<svg data-icon="' + icon + '"></svg>',
    cartridgeLoading: text => '<p>' + text + '</p>',
  });
}

test('game detail composes the approved section order and original interaction targets', () => {
  const {pp654GamePage} = fixture({
    meta: { released: '2023', developers:['One','Two'], genres:['A','B'], platforms:['PC','Switch'], summary:'<img> is text' },
    current: [{ gameId: 'game:known-alias', name: game.name, status:'Playing Regularly' }], reviews:[{id:'review-id'}],
    saved:[id], collections:[{games:[id]}],
  });
  const html = pp654GamePage();
  const parts = ['data-654action="back"', 'class="pp654title"', 'pp654statusPill', 'data-game-details', 'data-pp10open',
    'id="pp654friendActivity"', 'id="pp656personalscore"', 'id="pp656communityscore"', 'data-game-average-playtime',
    'class="pp654actions"', 'About the Game', 'data-654action="mine"', 'Community Reviews'];
  assert.ok(parts.every((part, i) => html.indexOf(part) >= 0 && (!i || html.indexOf(part) > html.indexOf(parts[i - 1]))));
  assert.match(html, /pp654statusPill" data-654action="status"/);
  assert.match(html, /data-654action="status"[^>]*>.*?<span>Status<\/span>/);
  assert.match(html, /data-654action="review"[^>]*>.*?<span>Review<\/span>/);
  assert.match(html, /data-654action="backlog"[^>]*aria-pressed="true"/);
  assert.match(html, /data-654action="collection"[^>]*data-active="true"/);
  assert.match(html, /data-654action="mine">View my reviews \(1\)/);
  assert.match(html, /data-game-field="developers">One, Two/);
  assert.match(html, /aria-label="PC"/);
  assert.match(html, /aria-label="Switch"/);
  assert.match(html, /data-game-summary>&lt;img&gt; is text/);
  assert.match(html, /data-game-average-playtime="igdb:123" hidden/);
});

test('missing or differently cataloged data leaves the existing empty-score and empty-metadata states', () => {
  const html = fixture({current:[{gameId:'igdb:124', name:game.name, status:'Playing'}]}).pp654GamePage();
  assert.doesNotMatch(html, /pp654statusPill/);
  assert.match(html, /data-654action="personal-score" disabled/);
  assert.match(html, /pp654unreviewed/);
  assert.match(html, /Not reviewed/);
  assert.match(html, /data-game-field="released">Unknown/);
  assert.match(html, /data-game-about hidden/);
  assert.match(html, /id="pp654friendActivity"><\/div>/);
});

test('the asynchronous metadata painter fills summary with text, not markup', () => {
  const {paintGameMetadata} = fixture();
  const summary = {};
  const about = { hidden: true, querySelector: selector => selector === '[data-game-summary]' ? summary : null };
  const details = {
    querySelectorAll: () => [], querySelector: () => undefined,
    closest: () => ({querySelector: () => about}),
  };
  paintGameMetadata(details, {summary: '<em>literal markup</em>'});
  assert.equal(about.hidden, false);
  assert.equal(summary.textContent, '<em>literal markup</em>');
});

test('many platforms are compact without losing any accessible platform names', () => {
  const platforms = ['PC', 'PS4', 'PS5', 'Xbox', 'Switch', 'Switch 2', 'Linux'];
  const html = fixture({meta:{platforms}}).pp654GamePage();
  assert.match(html, /data-platforms-dense data-game-platforms/);
  assert.equal((html.match(/data-platform-name=/g) || []).length, platforms.length);
  for (const name of platforms) assert.ok(html.includes('aria-label="' + name + '"'));
  assert.doesNotMatch(fixture({meta:{platforms:['PC']}}).pp654GamePage(), /data-platforms-dense/);
});

test('About starts with four complete sentences when possible, and short or missing entries do not offer a toggle', () => {
  const summary = 'Dr. Malik arrives. The clock reads 2.5 hours. Can you help? “Go now!” Then the valley changes. A sixth sentence.';
  const html = fixture({meta:{summary}}).pp654GamePage();
  assert.ok(html.includes('data-game-summary>Dr. Malik arrives. The clock reads 2.5 hours. Can you help? “Go now!”</span>'));
  assert.match(html, /data-game-summary-rest>Then the valley changes\. A sixth sentence\./);
  assert.match(html, /data-game-summary-content aria-hidden="true" inert/);
  assert.match(html, /data-game-summary-toggle aria-expanded="false" aria-controls="pp654aboutMore">/);
  assert.match(fixture({meta:{summary:'One. Two. Three. Four.'}}).pp654GamePage(), /data-game-summary-toggle[^>]* hidden>/);
});
