import { isPlayingRegularlyStatus, isPlayingStatus } from '../domain/currently-playing.js';
import { publishedPrimaryEventId } from '../domain/primary-game.js';
import type { ActivityPost } from '../domain/models.js';
import { isDeletionAwareStatusId, isDeletionAwareStatusPost } from './activity-sync.js';

// Approved display-only cutover. Changing this does not write or delete history.
export const legacyPlayingResetEnabled: boolean = true;

type LocalCurrentRow = { id?: string; status?: string; action?: string };

export function keepOwnerCurrentStatus(row: LocalCurrentRow, reset = legacyPlayingResetEnabled, guards?: ReadonlySet<string>) {
  return (!isPlayingStatus(row) && !isPlayingRegularlyStatus(row)) || ((!reset || isDeletionAwareStatusId(row.id)) && !guards?.has(row.id || ''));
}

type SharedCurrentRow = Pick<ActivityPost, 'type' | 'postId' | 'authorId' | 'status' | 'action'>;

export function keepSharedCurrentStatus(row: SharedCurrentRow, reset = legacyPlayingResetEnabled, guards?: ReadonlySet<string>) {
  return (!isPlayingStatus(row) && !isPlayingRegularlyStatus(row)) || ((!reset || isDeletionAwareStatusPost(row)) &&
    !guards?.has(publishedPrimaryEventId(row.authorId || '', row.postId)));
}
