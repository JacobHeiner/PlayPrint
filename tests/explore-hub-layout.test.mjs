import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../app/ui/' + path, import.meta.url), 'utf8');

function between(source, start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first);
  return source.slice(first + 'export '.length, last);
}

test('Explore hub mounts discovery in order and retains the original game/player search targets', () => {
  const html = new Function('profileConnection', 'exploreSearchBarMarkup', 'exploreDiscoveryMount', 'pp653Credit',
    'exploreReviewSectionsEnabled', 'exploreReviewsMarkup', between(read('discovery.js'), 'export function pp651Search()', 'export function mountExploreHub') + 'return pp651Search();')(
      { activeTab: 'Users' }, () => 'FLOATING_SEARCH', () => 'DISCOVERY_RAILS', () => 'IGDB_CREDIT', false, () => assert.fail('disabled panel was rendered'));
  assert.match(html, /data-explore-hub/);
  assert.doesNotMatch(html, /Popular Reviews|Global Reviews|data-explore-reviews/);
  const positions = ['FLOATING_SEARCH', 'data-explore-discovery-content', 'DISCOVERY_RAILS', 'IGDB_CREDIT', 'data-explore-search-results hidden', 'id="pp651results"'].map(label => html.indexOf(label));
  assert.ok(positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1])));
  assert.match(html, /data-651tab="Games" aria-pressed="false"/);
  assert.match(html, /data-651tab="Users" class="chosen" aria-pressed="true"/);
});

test('Home keeps its Friends feed, carousel and status action, not the relocated review tabs', () => {
  const markup = new Function('friendsArePlayingMount', 'homeFeedPending', 'pp633Icon',
    between(read('feed.js'), 'export function pp64home()', 'export function social(') + 'return pp64home();')(
    () => 'FRIENDS_CAROUSEL', 'FEED_PENDING', () => '');
  assert.doesNotMatch(markup, /data-id="Friends"|ppHomeFriendsOnly/);
  assert.ok(markup.indexOf('FRIENDS_CAROUSEL') < markup.indexOf('data-home-pull-space'));
  assert.ok(markup.indexOf('data-home-pull-space') < markup.indexOf('id="pp652feed"'));
  assert.match(markup, /FRIENDS_CAROUSEL/);
  assert.match(markup, /id="pp652feed"/);
  assert.match(markup, /Update Status/);
  assert.doesNotMatch(markup, /Popular|Global/);
});

test('disabled panel entry points cannot touch its host or construct a review reader', () => {
  const entryPoints = between(read('explore-reviews.js'), 'export function mountExploreReviews', 'class Panel')
    .replaceAll('export function ', 'function ');
  const { mountExploreReviews, setExploreReviewsVisible, refreshExploreReviews } = new Function(
    'exploreReviewSectionsEnabled', 'find', 'document',
    entryPoints + 'return { mountExploreReviews, setExploreReviewsVisible, refreshExploreReviews };',
  )(false, () => assert.fail('review mount attempted to find host'), {
    querySelectorAll: () => assert.fail('review refresh attempted to find hosts'),
  });
  mountExploreReviews({});
  setExploreReviewsVisible(true, {});
  refreshExploreReviews();
  assert.match(read('explore-reviews.js'), /export const exploreReviewSectionsEnabled = false/);
});
