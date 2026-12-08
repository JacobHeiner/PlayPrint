import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../app/ui/public-profile.js', import.meta.url), 'utf8');
const start = source.indexOf('else if (pp689Section === \'Playprint\')');
const end = source.indexOf('else if (pp689Section === \'Play Activity\')', start);
assert.ok(start >= 0 && end > start);
const renderFormation = new Function('friendsOnlyMessage', 'v', 'brand', 'esc', 'pp63Stage', 'empty',
  `const pp689Section = 'Playprint'; let body; if (false) {} ${source.slice(start, end)} return body;`);

function rendered(audience, artwork) {
  return renderFormation(() => audience === 'public' ? '' : 'PlayPrint is not shared with you.',
    { displayName: 'Player', artwork, reviewCount: 10 }, '', String, () => 'Stage', 'No shared artwork yet.');
}

test('visitor PlayPrint obeys review audience before using a stale formation summary', () => {
  const sample = 'data:image/jpeg;base64,MTIz';
  for (const audience of ['private', 'friends-not-eligible']) {
    const html = rendered(audience, sample);
    assert.equal(html, 'PlayPrint is not shared with you.');
    assert.doesNotMatch(html, /MTIz|10 reviews/);
  }
  assert.match(rendered('public', sample), /class="pp689PlayPrintCard".*10 reviews/);
  assert.equal(rendered('public', undefined), 'No shared artwork yet.');
});
