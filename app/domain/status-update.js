import { isPlayingStatus } from './currently-playing.js';
/** Renew an unverifiable Playing entry, without counting a same-status renewal as a new milestone. */
export function planStatusUpdate(status, previous, edit = false, previousIsCurrent = false) {
    const playing = isPlayingStatus({ status });
    const same = previous?.status === status || (playing && !!previous && isPlayingStatus(previous));
    const renewPlaying = !edit && playing && same && !previousIsCurrent;
    return {
        save: edit || !same || renewPlaying,
        achievementTransition: !edit && !same,
        renewPlaying,
    };
}
/** A blank Playing note still belongs in activity and the journal, never as a new Home card. */
export function statusFeedChoice(status, note, choice) {
    return choice === true && isPlayingStatus({ status }) && !note.trim() ? false : choice;
}
