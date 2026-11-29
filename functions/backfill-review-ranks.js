// Run once using Application Default Credentials after deploying the feed functions.
const { initializeApp } = require('firebase-admin/app');
const { FieldPath, getFirestore } = require('firebase-admin/firestore');
const { syncReviewRank } = require('./review-ranks.js');

const projectId = process.argv[2];
if (!projectId) throw Error('Provide the Firebase project ID.');
initializeApp({ projectId });
const db = getFirestore();

async function main() {
  const reviews = db.collection('apps/playprint/activity').where('type', '==', 'review')
    .orderBy(FieldPath.documentId()).limit(100);
  let cursor;
  let processed = 0;
  do {
    const page = await (cursor ? reviews.startAfter(cursor) : reviews).get();
    if (page.empty) break;
    for (let i = 0; i < page.size; i += 8) {
      await Promise.all(page.docs.slice(i, i + 8).map(doc => syncReviewRank(db, doc.id)));
    }
    processed += page.size;
    cursor = page.docs.at(-1);
    console.log('Reviews indexed:', processed);
  } while (cursor);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
