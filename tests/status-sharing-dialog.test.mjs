import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { planStatusUpdate, statusFeedChoice } from '../app/domain/status-update.js';
import { isSharedHomeStatus } from '../app/domain/home-activity.js';
import { keepOwnerCurrentStatus } from '../app/services/current-status-policy.js';
import { isDeletionAwareStatusPost } from '../app/services/activity-sync.js';

const source = readFileSync(new URL('../app/ui/activity.js', import.meta.url), 'utf8');
const start = source.indexOf('export function pp64update(');
const end = source.indexOf('export function pp64activity(', start);
assert.ok(start >= 0 && end > start);

// Exercise the actual compiled dialog renderer and save callback against a tiny local form fixture.
const buildUpdate = new Function('deps', `
  const { catalogCanonicalId, planStatusUpdate, statusFeedChoice, pp64current, pp64events, pp64pick, pp64mark, pp64word, pp645id, pp645newId,
    v6game, v6cover, v61dialog, session, hasStatusFeedSharing, isDeletionAwareStatusPost, keepOwnerCurrentStatus, ownerPlayingGuards,
    esc, writePref, readPref, pp654Backlog, pp656RecordBacklogMembership,
    invalidateOwnerPrimaryAfterStatusChange, render, platformSelector, bindPlatformSelector, readPlatformSelection,
    suggestedPlayPlatform, rememberPlayPlatform } = deps;
  ${source.slice(start + 'export '.length, end)}
  return pp64update;
`);

const activities = 'playprint.activity.v1';
const newer = { id:'status:v7-delete-aware:current', gameId:'igdb:1', time:42, status:'Playing', note:'old' };
const legacy = { ...newer, id:'status:legacy' };

function fixture({ edit = null, old = null, supported = true, uid = 'owner', initial = 'Paused', note = 'note', guards = new Set(), suggestions = {} } = {}) {
  const values = new Map([[activities, edit ? [edit] : old ? [old] : []]]);
  const calls = [];
  const session = { uid };
  let dialog;
  let pick;
  let cancelPicker;
  let dialogCount = 0;
  const update = buildUpdate({
    keepOwnerCurrentStatus, ownerPlayingGuards: () => guards,
    catalogCanonicalId: id => id === 'game-legacy-1' ? 'igdb:1' : id, planStatusUpdate, statusFeedChoice, session, hasStatusFeedSharing: () => supported, isDeletionAwareStatusPost,
    pp64events: () => values.get(activities), pp64current: () => values.get(activities),
    pp64mark: () => '', pp64word: ({ status }) => status,
    v6game: id => ({ name: 'Test Game ' + id }), v6cover: () => '', esc: x => String(x),
    pp645id: event => event.id, pp645newId: () => 'status:v7-delete-aware:new',
    suggestedPlayPlatform: id => suggestions[id],
    platformSelector: (_id, value) => '<select data-test-platform="' + (value || '') + '"></select>',
    bindPlatformSelector: (host, f) => { host.platformChanged = f; },
    readPlatformSelection: host => host.platform || undefined,
    rememberPlayPlatform: (id, value) => calls.push({ id, value }),
    pp64pick: (callback, _suggest, onCancel) => { pick = callback; cancelPicker = onCancel; },
    pp654Backlog: () => [], pp656RecordBacklogMembership() {}, render: () => calls.push('render'),
    invalidateOwnerPrimaryAfterStatusChange: events => calls.push({ primaryAfterSave: events.map(event => event.id) }),
    readPref: (key, fallback) => values.get(key) || fallback,
    writePref: (key, value) => { values.set(key, value); calls.push(key); return true; },
    v61dialog: html => {
      const match = html.match(/data-status-share-to-feed( checked)?>/);
      const checkbox = match ? { checked: !!match[1] } : null;
      const textarea = { value: dialogCount++ ? html.match(/<textarea[^>]*>(.*?)<\/textarea>/)?.[1] || '' : note };
      return dialog = {
        html, checkbox, closed:false, platform: html.match(/data-test-platform="([^"]*)"/)?.[1] || undefined,
        classList:{ add() {} },
        close() { this.closed = true; },
        querySelectorAll: () => [],
        querySelector: key => key === 'textarea' ? textarea : checkbox,
      };
    },
  });
  update('igdb:1', edit, initial);
  return {
    session,
    get dialog() { return dialog; },
    get saved() { return values.get(activities); },
    calls,
    support(value) { supported = value; },
    click(id) { dialog.onclick({ target: { closest: () => ({ id, dataset: {}, hasAttribute: () => false }) } }); },
    chooseGame(id) { pick(id); },
    cancelGameChange() { cancelPicker(); },
    choosePlatform(value) { dialog.platform = value; dialog.platformChanged(value); },
  };
}

test('capability-gated new checkbox defaults checked; unchecking keeps the normal status in the same history', () => {
  const form = fixture();
  assert.equal(form.dialog.checkbox.checked, true);
  form.dialog.checkbox.checked = false;
  form.click('pp64post');
  assert.deepEqual(form.saved.map(({ id, status, note, feedShared }) => ({ id, status, note, feedShared })),
    [{ id:'status:v7-delete-aware:new', status:'Paused', note:'note', feedShared:false }]);
  assert.equal(form.dialog.closed, true);
  assert.ok(form.calls.includes('playprint.achievementStatusHistory.v1'));
  assert.ok(form.calls.some(call => call.primaryAfterSave?.includes(form.saved[0].id)));
  const shared = fixture();
  shared.click('pp64post');
  assert.equal(shared.saved[0].feedShared, true);
});

test('edits preserve explicit choice and exact ID, and old eligible events must opt in', () => {
  for (const prior of [true, false, undefined]) {
    const form = fixture({ edit: { ...newer, feedShared: prior } });
    assert.equal(form.dialog.checkbox.checked, prior === true);
    if (prior === undefined) form.dialog.checkbox.checked = true;
    form.click('pp64post');
    assert.equal(form.saved.length, 1);
    assert.equal(form.saved[0].id, newer.id);
    assert.equal(form.saved[0].time, newer.time);
    assert.equal(form.saved[0].feedShared, prior === false ? false : true);
  }
  const form = fixture({ edit:legacy });
  assert.equal(form.dialog.checkbox, null);
  form.click('pp64post');
  assert.equal(form.saved[0].id, legacy.id);
  assert.ok(!Object.hasOwn(form.saved[0], 'feedShared'));
});

test('disabled capability and account changes fail closed without dropping an existing explicit flag', () => {
  const unsupported = fixture({ supported:false });
  assert.equal(unsupported.dialog.checkbox, null);
  unsupported.click('pp64post');
  assert.ok(!Object.hasOwn(unsupported.saved[0], 'feedShared'));
  const lost = fixture({ edit:{ ...newer, feedShared:false } });
  lost.dialog.checkbox.checked = true;
  lost.support(false);
  lost.click('pp64post');
  assert.equal(lost.saved[0].feedShared, false);
  const switched = fixture();
  switched.session.uid = 'another-account';
  switched.click('pp64post');
  assert.deepEqual(switched.saved, []);
});

test('reopening the game picker retains the checkbox draft; unchanged status does not publish a duplicate', () => {
  const form = fixture();
  form.dialog.checkbox.checked = false;
  form.click('pp64change');
  form.chooseGame('igdb:2');
  assert.equal(form.dialog.checkbox.checked, false);
  form.click('pp64post');
  assert.equal(form.saved[0].gameId, 'igdb:2');
  assert.equal(form.saved[0].feedShared, false);
  const duplicate = fixture({ old:newer, initial:'Playing' });
  duplicate.click('pp64post');
  assert.deepEqual(duplicate.saved, [newer]);
  assert.ok(!duplicate.calls.includes(activities));
});


test('renewing an old Playing status saves one safe current event, retains the journal and does not credit a milestone again', () => {
  const form = fixture({ old:legacy, initial:'Playing', note:'  ' });
  form.click('pp64post');
  assert.equal(form.saved.length, 2);
  assert.deepEqual(form.saved[1], legacy);
  assert.equal(form.saved[0].status, 'Playing');
  assert.equal(form.saved[0].action, 'Started playing again');
  assert.equal(form.saved[0].note, '');
  assert.equal(form.saved[0].feedShared, false);
  assert.ok(!form.calls.includes('playprint.achievementStatusHistory.v1'));
  form.click('pp64post');
  assert.equal(form.saved.length, 2, 'a repeated click does not create another Playing event');
});

test('new Playing goes to Home only with a trimmed note and checked sharing', () => {
  for (const [note, checked, shared] of [[' ', true, false], [' hello ', true, true], [' hello ', false, false]]) {
    const form = fixture({ initial:'Playing', note });
    form.dialog.checkbox.checked = checked;
    form.click('pp64post');
    assert.equal(form.saved.length, 1);
    const row = form.saved[0];
    assert.equal(row.note, note.trim());
    assert.equal(row.feedShared, shared);
    assert.equal(isSharedHomeStatus({ ...row, type:'status', authorId:'owner',
      postId:encodeURIComponent('owner:' + row.id) }), shared);
  }
});


test('a verified legacy game alias can renew under the selected exact ID without rewriting the history', () => {
  const previous = { ...legacy, gameId:'game-legacy-1' };
  const form = fixture({ old:previous, initial:'Playing' });
  form.click('pp64post');
  assert.equal(form.saved[0].gameId, 'igdb:1');
  assert.deepEqual(form.saved[1], previous);
  assert.ok(!form.calls.includes('playprint.achievementStatusHistory.v1'));
});


test('selecting Playing renews a superseded event and keeps it in history without duplicate achievement credit', () => {
  const form = fixture({ old: newer, initial: 'Playing', note: '', guards: new Set([newer.id]) });
  form.click('pp64post');
  assert.deepEqual(form.saved.map(event => event.id), ['status:v7-delete-aware:new', newer.id]);
  assert.equal(form.saved[0].feedShared, false);
  assert.ok(!form.calls.includes('playprint.achievementStatusHistory.v1'));
});

test('platform follows the status, remembers a new selection and is placed before the written note', () => {
  const form = fixture({ suggestions: { 'igdb:1': 'Nintendo Switch 2' } });
  assert.ok(form.dialog.html.indexOf('data-test-platform') < form.dialog.html.indexOf('<textarea'));
  assert.equal(form.dialog.platform, 'Nintendo Switch 2');
  form.click('pp64post');
  assert.equal(form.saved[0].platform, 'Nintendo Switch 2');
  assert.ok(form.calls.some(call => call.id === 'igdb:1' && call.value === 'Nintendo Switch 2'));
});

test('editing an old unset status does not invent a suggestion, and clearing a saved platform persists null', () => {
  const unset = fixture({ edit: newer, suggestions: { 'igdb:1': 'PC' } });
  assert.equal(unset.dialog.platform, undefined);
  unset.click('pp64post');
  assert.ok(!Object.hasOwn(unset.saved[0], 'platform'));
  assert.ok(!unset.calls.some(call => call.id === 'igdb:1'));
  const edit = fixture({ edit: { ...newer, platform: 'PC' } });
  assert.equal(edit.dialog.platform, 'PC');
  edit.choosePlatform(undefined);
  edit.click('pp64post');
  assert.equal(edit.saved[0].platform, null);
  assert.equal(edit.saved[0].id, newer.id);
  assert.equal(edit.saved[0].time, newer.time);
  assert.ok(edit.calls.some(call => call.id === 'igdb:1' && call.value === undefined));
  assert.ok(!edit.calls.includes('playprint.achievementStatusHistory.v1'));
});

test('platform-only change of an unchanged status does not duplicate, replace a note, or award XP', () => {
  const old = { ...newer, gameId: 'game-legacy-1', feedShared: true, platform: 'PC' };
  const form = fixture({ old, initial: 'Playing' });
  form.choosePlatform('Other');
  form.click('pp64post');
  assert.deepEqual(form.saved, [{ ...old, platform: 'Other' }]);
  assert.ok(!form.calls.includes('playprint.achievementStatusHistory.v1'));
});

test('changing game keeps the note and sharing choice but uses that edition’s platform suggestion', () => {
  const form = fixture({ suggestions: { 'igdb:1': 'PC', 'igdb:2': 'Nintendo Switch 2' }, note: 'keep this' });
  form.choosePlatform('Multiple Platforms');
  form.dialog.checkbox.checked = false;
  form.click('pp64change');
  form.cancelGameChange();
  assert.equal(form.dialog.platform, 'Multiple Platforms');
  form.click('pp64change');
  form.chooseGame('igdb:2');
  assert.equal(form.dialog.platform, 'Nintendo Switch 2');
  form.click('pp64post');
  assert.equal(form.saved[0].note, 'keep this');
  assert.equal(form.saved[0].feedShared, false);
  assert.equal(form.saved[0].platform, 'Nintendo Switch 2');
});


test('explicit platform-only editing preserves legacy sharing absence and Journal contents', () => {
  const prior = { ...newer, action: 'Started playing', platform: 'PC' };
  const form = fixture({ edit: prior, initial: null, note: prior.note });
  form.choosePlatform('Multiple Platforms');
  form.click('pp64post');
  assert.deepEqual(form.saved, [{ ...prior, platform: 'Multiple Platforms' }]);
  assert.ok(!form.calls.includes('playprint.achievementStatusHistory.v1'));
  assert.ok(!form.calls.some(call => call.primaryAfterSave));
});
