import test, { before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

const emulatorAvailable = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const projectId = 'demo-playprint-social-inbox';
let env;
const proposal = readFileSync(new URL('../docs/PHASE_6_2_6_FIRESTORE_RULES_PROPOSAL.md', import.meta.url), 'utf8')
  .match(/```firestore\n([\s\S]*?)\n```/)?.[1];
const activeRules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const anchor = '    match /apps/playprint/games/{gameId} {';
assert.ok(proposal, 'proposal contains one Firestore rules block');
assert.equal(activeRules.split(anchor).length, 2, 'whole active ruleset has one insertion anchor');
const inboxRulePath = 'match /apps/playprint/socialAchievementInboxes/';
const inboxRuleCount = activeRules.split(inboxRulePath).length - 1;
assert.ok(inboxRuleCount <= 1, 'active ruleset does not duplicate the inbox match');
if (inboxRuleCount) assert.ok(activeRules.includes(proposal), 'committed inbox match exactly matches the approved proposal');
const completeProposedRules = inboxRuleCount
  ? activeRules
  : activeRules.replace(anchor, `${proposal}\n\n${anchor}`);

before(async () => {
  if (emulatorAvailable) env = await initializeTestEnvironment({
    projectId,
    firestore: { rules: completeProposedRules },
  });
});
beforeEach(async () => {
  if (!emulatorAvailable) return;
  await env.clearFirestore();
  await seedPublicPost();
});
after(async () => { await env?.cleanup(); });

function skipOrTest(name, callback) {
  test(name, { skip: !emulatorAvailable }, callback);
}

const path = (uid, eventId) => `apps/playprint/socialAchievementInboxes/${uid}/events/${eventId}`;
const evidence = (overrides = {}) => ({
  kind: 'reaction', recipientUid: 'owner', actorUid: 'actor', postId: 'post', postType: 'review',
  reaction: 'like', createdAt: serverTimestamp(), ...overrides,
});
const commentEvidence = (overrides = {}) => {
  const row = evidence({ kind: 'comment', ...overrides });
  delete row.reaction;
  return row;
};

async function seedPublicPost() {
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'apps/playprint/activity/post'), { authorId: 'owner', type: 'review' });
    await setDoc(doc(db, 'apps/playprint/activity/post/reactions/actor'), { reaction: 'like', createdAt: serverTimestamp() });
    await setDoc(doc(db, 'apps/playprint/activity/post/comments/comment-1'), {
      authorId: 'actor', text: 'A comment', createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'apps/playprint/activity/post/comments/parent'), {
      authorId: 'owner', text: 'Parent', createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'apps/playprint/activity/post/commentReplies/reply-1'), {
      authorId: 'actor', text: 'A reply', parentId: 'parent', createdAt: serverTimestamp(),
    });
  });
}

skipOrTest('full proposed rules allow qualifying reaction, comment, and reply evidence creation', async () => {
  const db = env.authenticatedContext('actor').firestore();
  await assertSucceeds(setDoc(doc(db, path('owner', 'post__actor')), evidence()));
  await assertSucceeds(setDoc(doc(db, path('owner', 'post__comment__comment-1')), commentEvidence({
    collectionName: 'comments', commentId: 'comment-1', text: 'A comment',
  })));
  await assertSucceeds(setDoc(doc(db, path('owner', 'post__comment__reply-1')), commentEvidence({
    collectionName: 'commentReplies', commentId: 'reply-1', text: 'A reply',
  })));
});

skipOrTest('full proposed rules reject impersonation, recipient mismatch, and missing or mismatched source interactions', async () => {
  const db = env.authenticatedContext('actor').firestore();
  await assertFails(setDoc(doc(db, path('owner', 'post__actor-2')), evidence({ actorUid: 'actor-2' })));
  await assertFails(setDoc(doc(db, path('other', 'post__actor')), evidence()));
  await assertFails(setDoc(doc(db, path('owner', 'post__actor')), evidence({ reaction: 'funny' })));
  await assertFails(setDoc(doc(db, path('owner', 'post__actor')), evidence({ postId: 'missing' })));
  await assertFails(setDoc(doc(db, path('owner', 'post__comment__comment-1')), commentEvidence({
    collectionName: 'comments', commentId: 'comment-1', text: 'Mismatched source text',
  })));
  await assertFails(setDoc(doc(db, path('owner', 'post__comment__comment-2')), commentEvidence({
    collectionName: 'comments', commentId: 'comment-2', text: 'A comment',
  })));
  await assertFails(setDoc(doc(db, path('owner', 'post__comment__comment-1')), commentEvidence({
    actorUid: 'someone-else', collectionName: 'comments', commentId: 'comment-1', text: 'A comment',
  })));
});

skipOrTest('inbox reads, updates, deletes, account isolation, and private ledger access stay restricted', async () => {
  const actor = env.authenticatedContext('actor').firestore();
  const owner = env.authenticatedContext('owner').firestore();
  const other = env.authenticatedContext('other').firestore();
  const inboxDoc = doc(actor, path('owner', 'post__actor'));
  await assertSucceeds(setDoc(inboxDoc, evidence()));
  await assertFails(getDoc(inboxDoc));
  await assertFails(updateDoc(inboxDoc, { reaction: 'funny' }));
  await assertFails(deleteDoc(inboxDoc));
  await assertFails(getDoc(doc(other, path('owner', 'post__actor'))));
  await assertFails(deleteDoc(doc(other, path('owner', 'post__actor'))));
  await assertFails(getDocs(collection(actor, 'apps/playprint/socialAchievementInboxes/owner/events')));
  await assertSucceeds(getDoc(doc(owner, path('owner', 'post__actor'))));
  await assertSucceeds(getDocs(collection(owner, 'apps/playprint/socialAchievementInboxes/owner/events')));
  await assertSucceeds(deleteDoc(doc(owner, path('owner', 'post__actor'))));
  await assertFails(setDoc(doc(actor, 'apps/playprint/users/owner/achievementState/summary'), { lifetimeXP: 999999 }));
});

skipOrTest('bounded fields and stable event IDs reject malformed or duplicate evidence; cleanup permits safe retry', async () => {
  const actor = env.authenticatedContext('actor').firestore();
  const owner = env.authenticatedContext('owner').firestore();
  await assertFails(setDoc(doc(actor, path('owner', 'bad-id')), evidence({ extra: true })));
  await assertFails(setDoc(doc(actor, path('owner', `${'p'.repeat(501)}__actor`)), evidence({ postId: 'p'.repeat(501) })));
  await assertFails(setDoc(doc(actor, path('owner', `post__comment__${'c'.repeat(501)}`)), commentEvidence({
    collectionName: 'comments', commentId: 'c'.repeat(501), text: 'A comment',
  })));
  await assertFails(setDoc(doc(actor, path('owner', 'post__comment__comment-1')), commentEvidence({
    collectionName: 'comments', commentId: 'comment-1', text: ' '.repeat(5001),
  })));
  const event = doc(actor, path('owner', 'post__actor'));
  await assertSucceeds(setDoc(event, evidence()));
  await assertFails(setDoc(event, evidence()));
  await assertSucceeds(deleteDoc(doc(owner, path('owner', 'post__actor'))));
  await assertSucceeds(setDoc(event, evidence()));
});

skipOrTest('archived evidence respects the existing post visibility rules', async () => {
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, 'apps/playprint/activityVisibility/archive-friends'), { authorId: 'owner', section: 'reviews' });
    await setDoc(doc(db, 'apps/playprint/profileSections/owner/sections/reviews'), { audience: 'friends' });
    await setDoc(doc(db, 'apps/playprint/profileSections/owner/sections/reviews/posts/archive-friends'), {
      authorId: 'owner', type: 'review',
    });
    await setDoc(doc(db, 'apps/playprint/activity/archive-friends/reactions/actor'), {
      reaction: 'like', createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'apps/playprint/activityVisibility/archive-private'), { authorId: 'owner', section: 'reviews' });
    await setDoc(doc(db, 'apps/playprint/profileSections/owner/sections/reviews/posts/archive-private'), {
      authorId: 'owner', type: 'review',
    });
    await setDoc(doc(db, 'apps/playprint/activity/archive-private/reactions/actor'), {
      reaction: 'like', createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'apps/playprint/activityVisibility/archive-private-owner2'), { authorId: 'owner-2', section: 'reviews' });
    await setDoc(doc(db, 'apps/playprint/profileSections/owner-2/sections/reviews'), { audience: 'private' });
    await setDoc(doc(db, 'apps/playprint/profileSections/owner-2/sections/reviews/posts/archive-private-owner2'), {
      authorId: 'owner-2', type: 'review',
    });
    await setDoc(doc(db, 'apps/playprint/activity/archive-private-owner2/reactions/actor'), {
      reaction: 'like', createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'apps/playprint/follows/actor_owner'), { from: 'actor', to: 'owner' });
    await setDoc(doc(db, 'apps/playprint/follows/owner_actor'), { from: 'owner', to: 'actor' });
  });
  const actor = env.authenticatedContext('actor').firestore();
  await assertSucceeds(setDoc(doc(actor, path('owner', 'archive-friends__actor')), evidence({ postId: 'archive-friends' })));
  await assertFails(setDoc(doc(actor, path('owner-2', 'archive-private-owner2__actor')), evidence({
    recipientUid: 'owner-2', postId: 'archive-private-owner2',
  })));
});

skipOrTest('ordinary interaction writes remain available when inbox evidence is denied', async () => {
  const actor = env.authenticatedContext('actor-2').firestore();
  await assertFails(setDoc(doc(actor, path('owner', 'post__actor-2')), evidence({ actorUid: 'actor-2' })));
  await assertSucceeds(setDoc(doc(actor, 'apps/playprint/activity/post/reactions/actor-2'), {
    reaction: 'applause', createdAt: serverTimestamp(),
  }));
  await assertSucceeds(setDoc(doc(actor, 'apps/playprint/activity/post/comments/comment-actor-2'), {
    authorId: 'actor-2', text: 'Still can comment', createdAt: serverTimestamp(),
  }));
});
