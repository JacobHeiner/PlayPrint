import type { FriendGameStatus } from './friend-game-activity.js';
import { isPlayingStatus } from './currently-playing.js';

type PreviousStatus = { status: string; action?: string };

/** Renew an unverifiable Playing entry, without counting a same-status renewal as a new milestone. */
export function planStatusUpdate(status: string, previous?: PreviousStatus, edit = false, previousIsCurrent = false, platformChanged = false) {
  const playing = isPlayingStatus({ status });
  const same = previous?.status === status || (playing && !!previous && isPlayingStatus(previous));
  const renewPlaying = !edit && playing && same && !previousIsCurrent;
  const updatePlatformOnly = !edit && same && !renewPlaying && platformChanged;
  return {
    save: edit || !same || renewPlaying || updatePlatformOnly,
    ...(updatePlatformOnly ? { updatePlatformOnly: true as const } : {}),
    achievementTransition: !edit && !same,
    renewPlaying,
  };
}

/** Opening the existing editor creates no history; an explicit submit is always intentional. */
export function intentionalStatusUpdate(status: string, previous?: PreviousStatus, edit = false, previousIsCurrent = false) {
  const plan = planStatusUpdate(status, previous, edit, previousIsCurrent);
  return { ...plan, save: true };
}

export function activityStatusWording(status: string, prior?: PreviousStatus) {
  if (status === 'Playing Regularly') return 'Playing regularly';
  if (status === 'Playing') {
    if (prior && isPlayingStatus(prior)) return 'Still playing';
    if (prior?.status === 'Completed') return 'Started replaying';
    if (prior?.status === 'Paused') return 'Resumed playing';
    if (prior?.status === 'Dropped') return 'Started playing again';
    return 'Started playing';
  }
  return status === 'Paused' ? 'Paused playing' : status;
}

/** A blank Playing note still belongs in activity and the journal, never as a new Home card. */
export function statusFeedChoice(status: string, note: string, choice: boolean | undefined) {
  return choice === true && (isPlayingStatus({ status }) || status === 'Playing Regularly') && !note.trim() ? false : choice;
}

/** Presentation only: a historical start is not recast as a current status just because it aged. */
export function homeStatusCardKind(status: FriendGameStatus | null, action?: string) {
  switch (status) {
    case 'Playing': return /^started (playing|replaying)\b/i.test(action?.trim() || '') ? 'started' : 'current';
    case 'Playing Regularly': return 'regular';
    case 'Completed': return 'completed';
    case 'Paused': return 'paused';
    case 'Stopped': return 'dropped';
    default: return null;
  }
}
