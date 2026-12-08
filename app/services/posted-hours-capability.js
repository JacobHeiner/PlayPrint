import { errorCode } from './firebase-types.js';
let confirmed = false;
let pending;
let nextCheck = 0;
export function checkPostedHoursPublication(fs, db) {
    if (confirmed)
        return Promise.resolve(true);
    if (pending)
        return pending;
    if (Date.now() < nextCheck)
        return Promise.resolve(false);
    pending = fs.getDocFromServer(fs.doc(db, 'apps', 'playprint', 'featureRules', 'postedPlayHoursV1'))
        .then(() => confirmed = true, reason => {
        nextCheck = Date.now() + (errorCode(reason) === 'permission-denied' ? 60_000 : 15_000);
        return false;
    }).finally(() => { pending = undefined; });
    return pending;
}
