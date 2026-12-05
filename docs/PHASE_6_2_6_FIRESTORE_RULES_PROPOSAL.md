# Phase 6.2.6A social evidence Firestore rules proposal

**Proposal only.** This change has not been added to active `firestore.rules` or published. Validate it with the full existing ruleset and emulator harness before the creator considers manual publication.

## Placement and complete proposed change

Insert this top-level match inside `service cloud.firestore / match /databases/{database}/documents`, immediately before the existing `match /apps/playprint/games/{gameId}`. Keep the current `firestore.rules` unchanged. This deliberately places recipient inboxes outside `/users/{uid}` so the existing recursive owner-only private-document rule cannot overlap and grant broader access.

```firestore
    match /apps/playprint/socialAchievementInboxes/{uid}/events/{eventId} {
      function validEnvelope() {
        let d = request.resource.data;
        return d.recipientUid == uid
          && d.actorUid == request.auth.uid
          && d.actorUid != uid
          && d.postId is string && d.postId.size() > 0 && d.postId.size() <= 500
          && d.postType in ['review', 'status']
          && d.createdAt == request.time;
      }

      function ownedVisiblePost(d) {
        let postPath = /databases/$(database)/documents/apps/playprint/activity/$(d.postId);
        let markerPath = /databases/$(database)/documents/apps/playprint/activityVisibility/$(d.postId);
        return canViewInteractions(d.postId)
          && (exists(postPath)
            ? get(postPath).data.authorId == uid && get(postPath).data.type == d.postType
            : exists(markerPath)
              && get(markerPath).data.authorId == uid
              && get(markerPath).data.section == activitySection(d.postType)
              && exists(archivedPostPath(uid, get(markerPath).data.section, d.postId))
              && get(archivedPostPath(uid, get(markerPath).data.section, d.postId)).data.authorId == uid
              && get(archivedPostPath(uid, get(markerPath).data.section, d.postId)).data.type == d.postType);
      }

      function validReactionEvidence() {
        let d = request.resource.data;
        let interactionPath = /databases/$(database)/documents/apps/playprint/activity/$(d.postId)/reactions/$(request.auth.uid);
        return d.keys().hasOnly(['kind', 'recipientUid', 'actorUid', 'postId', 'postType', 'reaction', 'createdAt'])
          && d.kind == 'reaction'
          && d.reaction in ['like', 'applause', 'funny', 'mindblown', 'love', 'fire']
          && eventId == d.postId + '__' + request.auth.uid
          && ownedVisiblePost(d)
          && exists(interactionPath)
          && get(interactionPath).data.keys().hasOnly(['reaction', 'createdAt'])
          && get(interactionPath).data.reaction == d.reaction;
      }

      function validCommentEvidence() {
        let d = request.resource.data;
        let commentPath = /databases/$(database)/documents/apps/playprint/activity/$(d.postId)/$(d.collectionName)/$(d.commentId);
        return d.keys().hasOnly(['kind', 'recipientUid', 'actorUid', 'postId', 'postType', 'collectionName', 'commentId', 'text', 'createdAt'])
          && d.kind == 'comment'
          && d.collectionName in ['comments', 'commentReplies']
          && d.commentId is string && d.commentId.size() > 0 && d.commentId.size() <= 500
          && eventId == d.postId + '__comment__' + d.commentId
          && d.text is string && d.text.size() > 0 && d.text.size() <= 5000
          && d.text.matches('[\\s\\S]*\\S[\\s\\S]*')
          && ownedVisiblePost(d)
          && exists(commentPath)
          && get(commentPath).data.authorId == request.auth.uid
          && get(commentPath).data.text == d.text
          && !get(commentPath).data.get('deleted', false);
      }

      allow get, list: if owner(uid);
      allow create: if signedIn() && validEnvelope()
        && (validReactionEvidence() || validCommentEvidence());
      allow update: if false;
      allow delete: if owner(uid);
    }
```

## Access and security behavior

- Authenticated nonanonymous actors can create only an event under a different recipient's account. The event has to match an existing interaction authored by that actor and the recipient's current visible post.
- Both currently public posts and archived posts use the existing `canViewInteractions` privacy check. Archived records must also match the recipient, section, and post type in the existing visibility marker and archived post document. Private archived content cannot be used to generate inbox evidence for an unauthorized actor.
- Recipient reads and deletes are account scoped. Other users cannot read, list, update, or delete the record. The actor cannot update/delete it. No rule grants access to the private achievement ledger, XP, or celebrations.
- The inbox is outside the existing `/users/{uid}` recursive match, eliminating an overlapping owner rule. Existing social permissions remain unchanged.
- Reaction IDs are `postId__actorUid`. Comment and reply IDs are `postId__comment__commentId`. A second create at the same ID is denied while the record exists. If the recipient has processed/deleted an event and it is recreated, the recipient's existing transactional activity marker and reward ledger prevent duplicate ownership or XP.

## Limits, abuse, and resource use

- `postId` and `commentId` are each limited to 500 characters; comment text is limited to 5,000 characters. The prior proposal's prose incorrectly said 1,200 and 1,500 characters. Current client-generated IDs fit the 1,500-character Firestore document-ID ceiling when these limits are enforced.
- Sender retry intents are stored in a per-actor localStorage queue capped at 50 records. Recipient inbox retrieval is capped at 200 records per account sync, and detailed threshold evaluation is capped at five posts per sync. Each affected post adds at most one read of 100 reactions and one read of up to 50 comments plus 50 replies. Thus the post-interaction check is bounded at 1,000 documents per sync, plus the 200 inbox records. Most batches use fewer reads. No polling loop is added.
- Every qualifying interaction can add one sender-side source verification read, one inbox write, one bounded inbox query row, and eventual recipient deletion. Repeated retries at the same deterministic event ID may be denied after an ambiguous successful write, but cannot pay twice. After recipient cleanup, a recreated event may be created again because the proposed create-only rule does not inspect private reward state; the recipient's stable transaction marker prevents duplicate ownership/XP, and only one evidence document exists at a time. A malicious actor can churn legitimate self-authored interactions or retry evidence, consuming Spark reads/writes. Client-side queues and rate limits are practical bounds, not server-enforced quotas. No paid service is required.
- Inbox permission denial never blocks the original reaction/comment. The sender keeps a bounded local retry intent and retries on an explicit account initialization or reconnect. If localStorage is unavailable, full, or cleared, or if the source interaction is deleted before permission is restored, that event may not reach the inbox. No client-only design can make a source write and cross-account inbox write atomic without trusted backend infrastructure.
- Threshold awards come only from the current per-post interaction query, never by combining inbox history. Evidence is deleted only after lifetime signals and current threshold checks finish. Threshold queries are bounded; a very old interaction outside the newest 100 reactions or newest 50 comments/replies in either collection can be missed on that pass. A later incoming interaction rechecks the post. A threshold that was reached and lost while the owner was offline is not inferred.

## Manual publication instructions

After creator review and successful emulator validation:

1. Open Firebase Console and select the existing PlayPrint project.
2. Open Firestore Database, then Rules. Compare the active rules to the production repository's `firestore.rules` at the approved commit.
3. Insert only the match above inside the documents match, immediately before the games match. Do not replace the ruleset wholesale or modify any other rule.
4. Review the full diff. Confirm the active user recursive rule is unchanged and the inbox match is at the top-level `/apps/playprint` path.
5. Publish manually, then verify actor create, recipient read/delete, cross-account denial, archived visibility, and direct achievement-ledger denial with authorized test accounts.
6. Treat inbox processing as production-operational only after the creator confirms publication and authenticated checks succeed.
