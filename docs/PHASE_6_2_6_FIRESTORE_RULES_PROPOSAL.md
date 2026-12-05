# Phase 6.2.6 social achievement inbox rules proposal

Do not deploy this proposal until it has been reviewed and the creator explicitly chooses to publish it. The checked-in `firestore.rules` file remains unchanged.

## Placement

Insert the following nested match inside the existing `match /apps/playprint/users/{uid}` block, before its closing brace. Keep the existing owner-only rules and every other rule unchanged.

```firestore
    match /socialAchievementInbox/{eventId} {
      function ownedPublicPost() {
        let postPath = /databases/$(database)/documents/apps/playprint/activity/$(request.resource.data.postId);
        return exists(postPath)
          && get(postPath).data.authorId == uid
          && get(postPath).data.authorId != request.auth.uid
          && get(postPath).data.type == request.resource.data.postType;
      }

      function validEnvelope() {
        let d = request.resource.data;
        return d.recipientUid == uid
          && d.actorUid == request.auth.uid
          && d.postId is string && d.postId.size() > 0 && d.postId.size() <= 500
          && d.postType in ['review', 'status']
          && d.createdAt == request.time;
      }

      function validReactionEvidence() {
        let d = request.resource.data;
        let interactionPath = /databases/$(database)/documents/apps/playprint/activity/$(d.postId)/reactions/$(request.auth.uid);
        return d.keys().hasOnly(['kind', 'recipientUid', 'actorUid', 'postId', 'postType', 'reaction', 'createdAt'])
          && d.kind == 'reaction'
          && d.reaction in ['like', 'applause', 'funny', 'mindblown', 'love', 'fire']
          && eventId == d.postId + '__' + request.auth.uid
          && ownedPublicPost()
          && exists(interactionPath)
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
          && ownedPublicPost()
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

## Access this permits

- A signed-in, non-anonymous actor can create one small evidence document under another player's inbox only when the matching public post belongs to that recipient and the actor's existing reaction or comment document is present with matching actor/content fields.
- Only the recipient can read or list their inbox. Only the recipient can delete processed evidence. No actor can update or delete an existing event. No rule grants access to the achievement summary, reward ledger, activity markers, or celebration records.
- Evidence documents are bounded to a 1,200-character post ID, 1,500-character comment ID, and 5,000-character comment text. Stable document IDs prevent the same actor/post reaction or comment ID from being written twice.

## Limitations and abuse considerations

- This proposal supports public activity posts. The current UI stores some archived interactions under a missing public parent document; those continue to work, but cannot create inbox evidence under this first ruleset. No reaction or comment is blocked if inbox creation is denied.
- Evidence is client initiated and is not a trusted server event. A determined actor can use their own client to create evidence for a real interaction they authored. The recipient evaluator still owns all award, XP, and celebration writes. Never treat the inbox as proof for account security or global rarity.
- The recipient deletes evidence after the existing transaction succeeds. Offline recipients retain events until they return, subject to Firestore account storage and normal database availability. This design adds per-interaction writes and reads, so abusive interaction volume could increase Spark usage. Recipient fetches are bounded to 200 oldest events per synchronization attempt; another account resume or reconnect drains the next page.
- Current and future inbox use requires exact agreement between the UI event ID and the Firestore rule expression. Test both comment collections, actor/recipient isolation, permission-denied fallback, and stable duplicate IDs in the Firebase Emulator before publication.

## Manual publication

1. Open Firebase Console and select the existing PlayPrint project.
2. Open Firestore Database, then Rules.
3. Compare the current deployed rules with the repository's `firestore.rules` at the approved production commit.
4. Insert only the nested match above inside `/apps/playprint/users/{uid}`. Do not replace the ruleset with this snippet.
5. Review the Rules diff and publish it manually.
6. Verify an actor can create evidence only for their own qualifying interaction on another user's post; verify the recipient can read/delete it; verify a different user cannot read, update, or delete it; verify the private achievement ledger remains owner-only.
7. After successful emulator and authenticated checks, confirm the rules are live before marking incoming offline inbox processing operational.
