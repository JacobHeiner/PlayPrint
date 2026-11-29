const { FieldValue } = require('firebase-admin/firestore');

const root = 'apps/playprint';

async function syncReviewRank(db, id) {
  const post = db.doc(root + '/activity/' + id);
  const rank = db.doc(root + '/reviewRanks/' + id);
  await db.runTransaction(async transaction => {
    const current = await transaction.get(post);
    const previous = await transaction.get(rank);
    const data = current.data();
    if (data?.type !== 'review') {
      if (previous.exists) transaction.delete(rank);
      return;
    }
    // Read the current aggregate on each retry so delayed or duplicated events
    // cannot overwrite a newer count. Every recount advances the rank version.
    const count = await post.collection('reactions').count().get();
    const samePost = previous.data()?.publishedAt?.isEqual(current.createTime);
    transaction.set(rank, {
      authorId: data.authorId,
      time: samePost ? previous.data().time : data.time,
      publishedAt: current.createTime,
      indexedAt: samePost ? previous.data().indexedAt : FieldValue.serverTimestamp(),
      likes: count.data().count,
      countedAt: FieldValue.serverTimestamp(),
    });
  });
}

module.exports = { syncReviewRank };
