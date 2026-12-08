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

/** A blank Playing note still belongs in activity and the journal, never as a new Home card. */
export function statusFeedChoice(status: string, note: string, choice: boolean | undefined) {
  return choice === true && isPlayingStatus({ status }) && !note.trim() ? false : choice;
}
