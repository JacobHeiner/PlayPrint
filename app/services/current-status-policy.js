import { isPlayingRegularlyStatus, isPlayingStatus } from '../domain/currently-playing.js';
import { publishedPrimaryEventId } from '../domain/primary-game.js';
import { isDeletionAwareStatusId, isDeletionAwareStatusPost } from './activity-sync.js';
// Approved display-only cutover. Changing this does not write or delete history.
export const legacyPlayingResetEnabled = true;
export function keepOwnerCurrentStatus(row, reset = legacyPlayingResetEnabled, guards) {
    return (!isPlayingStatus(row) && !isPlayingRegularlyStatus(row)) || ((!reset || isDeletionAwareStatusId(row.id)) && !guards?.has(row.id || ''));
}
export function keepSharedCurrentStatus(row, reset = legacyPlayingResetEnabled, guards) {
    return (!isPlayingStatus(row) && !isPlayingRegularlyStatus(row)) || ((!reset || isDeletionAwareStatusPost(row)) &&
        !guards?.has(publishedPrimaryEventId(row.authorId || '', row.postId)));
}
