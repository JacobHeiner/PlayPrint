import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { querySelector: () => null };
const { homeReviewStackMarkup, homeReviewAppendedMarkup, animateHomeStackOpen, animateHomeStackClose, animateHomeReviewAppended } = await import('../app/ui/home-review-stacks.js');

test('the lead card stays untouched and only the collapsed deck edges open extra reviews', () => {
  const lead = '<article class="pp656card"><button data-656like="review">Like</button><button data-656comment="review">Comment</button></article>';
  assert.equal(homeReviewStackMarkup('alice', lead, 0), lead);
  for (const count of [1, 2, 55]) {
    const markup = homeReviewStackMarkup('alice"><script>', lead, count);
    assert.equal((markup.match(/class="ppHomeReviewEdge"/g) || []).length, Math.min(2, count));
    assert.equal((markup.match(/data-home-review-stack-open/g) || []).length, 1);
    assert.ok(markup.indexOf(lead) < markup.indexOf('data-home-review-stack-open'));
    assert.match(markup, new RegExp('aria-label="Show ' + count + ' more review' + (count === 1 ? '' : 's') + '"'));
    assert.match(markup, /data-home-review-stack-open="alice&quot;&gt;&lt;script&gt;"/);
    assert.doesNotMatch(markup, /<script>/);
  }
});

test('expanded markup preserves supplied order and compact Close; appended cards remain independent', () => {
  const lead = '<article>Newest</article>', newer = '<article>Newer hidden</article>', older = '<article>Older hidden</article>';
  const expanded = homeReviewStackMarkup('alice', lead, 2, [newer, older]);
  assert.match(expanded, /data-home-review-stack-close="alice"[^>]*>Close<\/button>/);
  assert.doesNotMatch(expanded, /data-home-review-stack-open/);
  assert.ok(expanded.indexOf(lead) < expanded.indexOf(newer));
  assert.ok(expanded.indexOf(newer) < expanded.indexOf(older));
  const appended = homeReviewAppendedMarkup([newer, older]);
  assert.ok(appended.indexOf(newer) < appended.indexOf(older));
  assert.equal((appended.match(/data-home-review-appended-card/g) || []).length, 2);
  assert.doesNotMatch(appended, /data-home-review-stack-(?:open|close)/);
});

function fixture(reduced = false) {
  const result = { calls: [], resolvers: [] };
  const ownerDocument = { defaultView: {
    matchMedia: () => ({matches: reduced}), getComputedStyle: () => ({ opacity: '1', transform: 'none' }),
  }};
  const node = name => ({
    ownerDocument, getBoundingClientRect: () => ({ height: 160 }),
    animate(keyframes, options) {
      const call = { name, keyframes, options, cancelled: false };
      result.calls.push(call);
      return { finished: new Promise(resolve => result.resolvers.push(resolve)), cancel: () => { call.cancelled = true; } };
    },
  });
  const panel = Object.assign(node('panel'), {
    querySelector: () => node('close'), querySelectorAll: () => [node('second'), node('third')],
  });
  const root = Object.assign(node('root'), {
    querySelector: () => panel, querySelectorAll: () => [node('prior'), node('new')],
  });
  return {...result, root};
}

test('only dealt cards are staggered and append animation can be limited to the new tail', async () => {
  const { root, calls, resolvers } = fixture();
  animateHomeStackOpen(root);
  assert.deepEqual(calls.map(c => c.name), ['panel', 'second', 'third']);
  assert.equal(calls[0].keyframes[0].height, '0px');
  assert.match(calls[1].keyframes[0].transform, /rotate/);
  assert.deepEqual(calls.slice(1).map(c => [c.options.duration, c.options.delay]), [[400, 0], [400, 50]]);
  assert.equal(calls[0].options.duration, 460, 'the wrapper must settle after the last card');
  const close = animateHomeStackClose(root);
  assert.equal(animateHomeStackClose(root), close);
  assert.ok(calls[0].cancelled);
  assert.deepEqual(calls.slice(3, 5).map(c => [c.options.duration, c.options.delay]), [[320, 32], [320, 0]]);
  assert.equal(calls.at(-1).options.duration, 377);
  assert.equal(calls.at(-1).keyframes.at(-1).height,'0px');
  resolvers.forEach(finish => finish());
  await close;
  animateHomeReviewAppended(root, 1);
  assert.equal(calls.at(-1).name,'new');
  assert.equal(calls.at(-1).options.duration, 190, 'bottom reveal timing stays unchanged');
  assert.equal(calls.some(c => c.name === 'prior'),false);
});

test('reduced motion skips every optional animation', async () => {
  const { root, calls } = fixture(true);
  animateHomeStackOpen(root);
  await animateHomeStackClose(root);
  animateHomeReviewAppended(root);
  assert.deepEqual(calls, []);
});

test('only a collapsed deck displays one dot per review and hides its preview in a template', () => {
  const result = homeReviewStackMarkup('friend', '<article>A</article>', 2, [],
    { frontId: 'a', nextCard: '<article>B</article>', previousCard: '<article>C</article>', index: 1 });
  assert.match(result, /data-card-shuffle="a"/);
  assert.equal((result.match(/<span aria-hidden="true"(?: data-active)?>/g) || []).length, 3);
  assert.equal((result.match(/data-active/g) || []).length, 1);
  assert.match(result, /Review 2 of 3. Show next review/);
  assert.match(result, /<template data-card-shuffle-next><article>B<\/article><\/template>/);
  assert.match(result, /<template data-card-shuffle-previous><article>C<\/article><\/template>/);
  assert.doesNotMatch(homeReviewStackMarkup('friend','<article>A</article>',0), /data-card-shuffle/);
});
